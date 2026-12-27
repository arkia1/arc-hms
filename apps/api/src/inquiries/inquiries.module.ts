import { randomInt } from 'node:crypto';
import {
  INQUIRIES_PER_HOUR,
  INQUIRY_STATUSES,
  type Inquiry,
  type InquiryReceipt,
  type InquiryStatus,
  MESSAGE_MAX_LENGTH,
  type Page,
  REPLY_MAX_LENGTH,
} from '@cms/shared';
import { Body, Controller, Get, Injectable, Module, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { type CurrentUser, isStaff, OptionalAuth, StaffOnly, User } from '../auth/current-user.js';
import { AppError } from '../common/app-error.js';
import { offsetOf, PageQuery, toPage } from '../common/pagination.js';
import { Trim } from '../common/transforms.js';
import { UuidParam } from '../common/validation.js';
import { DatabaseService } from '../database/database.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { OutboxRepository } from '../notifications/outbox.repository.js';

export class CreateInquiryDto {
  @Trim() @IsString() @Length(1, 120) name: string;
  @Trim() @IsEmail() @MaxLength(254) email: string;
  @Trim() @IsString() @Length(1, MESSAGE_MAX_LENGTH) message: string;
  /** Hidden in the form. People leave it empty; spam bots fill it in. */
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

export class AnswerInquiryDto {
  @Trim() @IsString() @Length(1, REPLY_MAX_LENGTH) reply: string;
}

export class ListInquiriesQuery extends PageQuery {
  @IsOptional() @IsIn(INQUIRY_STATUSES) status?: InquiryStatus;
}

const COLUMNS = `id, reference, name, email, message, status, reply,
  replied_at as "repliedAt", created_at as "createdAt"`;

/** Easy to read out over the phone: no 0/O or 1/I. */
function createReference(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return `INQ-${Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('')}`;
}

@Injectable()
export class InquiriesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly outbox: OutboxRepository,
  ) {}

  async create(dto: CreateInquiryDto, user?: CurrentUser): Promise<InquiryReceipt> {
    const reference = createReference();
    // A bot gets a normal-looking answer, but nothing is saved.
    if (dto.website) return { reference };
    await this.db.query(
      `insert into public.inquiries (reference, client_id, name, email, message)
       values ($1, $2, $3, $4, $5)`,
      [reference, user?.id ?? null, dto.name, dto.email, dto.message],
    );
    return { reference };
  }

  async list(user: CurrentUser, query: ListInquiriesQuery): Promise<Page<Inquiry>> {
    const params = [isStaff(user) ? null : user.id, query.status ?? null];
    const where = `where ($1::uuid is null or client_id = $1) and ($2::text is null or status = $2)`;
    const [items, count] = await Promise.all([
      this.db.query<Inquiry>(
        `select ${COLUMNS} from public.inquiries ${where}
          order by created_at desc, id limit $3 offset $4`,
        [...params, query.pageSize, offsetOf(query)],
      ),
      this.db.query<{ total: number }>(
        `select count(*)::int as total from public.inquiries ${where}`,
        params,
      ),
    ]);
    return toPage(items, count[0]!.total, query);
  }

  /** Saves the reply and queues the email in one step. A question is answered once. */
  answer(user: CurrentUser, id: string, dto: AnswerInquiryDto): Promise<Inquiry> {
    return this.db.transaction(async (tx) => {
      const [current] = await tx.query<{ status: InquiryStatus }>(
        'select status from public.inquiries where id = $1 for update',
        [id],
      );
      if (!current) throw new AppError('NOT_FOUND');
      if (current.status === 'answered') {
        throw new AppError('INVALID_STATUS_CHANGE', 'This question was already answered.');
      }
      const [row] = await tx.query<Inquiry>(
        `update public.inquiries
            set status = 'answered', reply = $2, replied_by = $3, replied_at = now()
          where id = $1 returning ${COLUMNS}`,
        [id, dto.reply, user.id],
      );
      await this.outbox.add(
        {
          template: 'inquiry_reply',
          recipientEmail: row!.email,
          payload: {
            name: row!.name,
            reference: row!.reference,
            message: row!.message,
            reply: dto.reply,
          },
        },
        tx,
      );
      return row!;
    });
  }
}

@ApiTags('Inquiries')
@Controller('inquiries')
export class InquiriesController {
  constructor(private readonly inquiries: InquiriesService) {}

  /** Sends a question. No account needed; at most 5 per hour. */
  @OptionalAuth()
  @Throttle({ default: { limit: INQUIRIES_PER_HOUR, ttl: 3_600_000 } })
  @Post()
  create(
    @Body() dto: CreateInquiryDto,
    @User() user: CurrentUser | undefined,
  ): Promise<InquiryReceipt> {
    return this.inquiries.create(dto, user);
  }

  /** Clients see their own questions, staff see all. */
  @ApiBearerAuth()
  @Get()
  list(@User() user: CurrentUser, @Query() query: ListInquiriesQuery): Promise<Page<Inquiry>> {
    return this.inquiries.list(user, query);
  }

  @ApiBearerAuth()
  @StaffOnly()
  @Patch(':id')
  answer(
    @User() user: CurrentUser,
    @UuidParam() id: string,
    @Body() dto: AnswerInquiryDto,
  ): Promise<Inquiry> {
    return this.inquiries.answer(user, id, dto);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [InquiriesController],
  providers: [InquiriesService],
  exports: [InquiriesService],
})
export class InquiriesModule {}
