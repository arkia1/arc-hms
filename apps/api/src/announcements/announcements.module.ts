import {
  ANNOUNCEMENT_STATUSES,
  type Announcement,
  type AnnouncementStatus,
  type Page,
} from '@cms/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Module,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { type CurrentUser, Public, StaffOnly, User } from '../auth/current-user.js';
import { AppError } from '../common/app-error.js';
import { offsetOf, PageQuery, toPage } from '../common/pagination.js';
import { Trim } from '../common/transforms.js';
import { UuidParam } from '../common/validation.js';
import { DatabaseService } from '../database/database.service.js';

export class CreateAnnouncementDto {
  @Trim() @IsString() @Length(1, 160) title: string;
  @Trim() @IsString() @Length(1, 10_000) body: string;
  /** Saved as a draft unless "published" is sent. */
  @IsOptional() @IsIn(['draft', 'published']) status?: 'draft' | 'published';
}

export class UpdateAnnouncementDto {
  @IsOptional() @Trim() @IsString() @Length(1, 160) title?: string;
  @IsOptional() @Trim() @IsString() @Length(1, 10_000) body?: string;
  @IsOptional() @IsIn(ANNOUNCEMENT_STATUSES) status?: AnnouncementStatus;
}

export class ManageAnnouncementsQuery extends PageQuery {
  @IsOptional() @IsIn(ANNOUNCEMENT_STATUSES) status?: AnnouncementStatus;
}

const COLUMNS = `id, title, body, status, published_at as "publishedAt",
  created_at as "createdAt", updated_at as "updatedAt"`;

@Injectable()
export class AnnouncementsService {
  constructor(private readonly db: DatabaseService) {}

  async list(
    status: AnnouncementStatus | undefined,
    query: PageQuery,
  ): Promise<Page<Announcement>> {
    const [items, count] = await Promise.all([
      this.db.query<Announcement>(
        `select ${COLUMNS} from public.announcements where $1::text is null or status = $1
          order by coalesce(published_at, created_at) desc, id limit $2 offset $3`,
        [status ?? null, query.pageSize, offsetOf(query)],
      ),
      this.db.query<{ total: number }>(
        `select count(*)::int as total from public.announcements where $1::text is null or status = $1`,
        [status ?? null],
      ),
    ]);
    return toPage(items, count[0]!.total, query);
  }

  /** Drafts and archived news look like they do not exist. */
  async getPublished(id: string): Promise<Announcement> {
    const [row] = await this.db.query<Announcement>(
      `select ${COLUMNS} from public.announcements where id = $1 and status = 'published'`,
      [id],
    );
    if (!row) throw new AppError('NOT_FOUND');
    return row;
  }

  async create(user: CurrentUser, dto: CreateAnnouncementDto): Promise<Announcement> {
    const [row] = await this.db.query<Announcement>(
      `insert into public.announcements (title, body, status, published_at, created_by)
       values ($1, $2, $3, case when $3 = 'published' then now() end, $4) returning ${COLUMNS}`,
      [dto.title, dto.body, dto.status ?? 'draft', user.id],
    );
    return row!;
  }

  /** The publish date is set once, the first time an announcement goes online. */
  async update(id: string, dto: UpdateAnnouncementDto): Promise<Announcement> {
    const [row] = await this.db.query<Announcement>(
      `update public.announcements set
         title = coalesce($2, title), body = coalesce($3, body), status = coalesce($4, status),
         published_at = case when $4 = 'published' then coalesce(published_at, now()) else published_at end
       where id = $1 returning ${COLUMNS}`,
      [id, dto.title, dto.body, dto.status],
    );
    if (!row) throw new AppError('NOT_FOUND');
    return row;
  }

  async delete(id: string): Promise<void> {
    const rows = await this.db.query(
      'delete from public.announcements where id = $1 returning id',
      [id],
    );
    if (rows.length === 0) throw new AppError('NOT_FOUND');
  }
}

@ApiTags('Announcements')
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  /** Published news, newest first. */
  @Public()
  @Get()
  list(@Query() query: PageQuery): Promise<Page<Announcement>> {
    return this.announcements.list('published', query);
  }

  /** All announcements, including drafts and archived ones. */
  @ApiBearerAuth()
  @StaffOnly()
  @Get('manage')
  listAll(@Query() query: ManageAnnouncementsQuery): Promise<Page<Announcement>> {
    return this.announcements.list(query.status, query);
  }

  @Public()
  @Get(':id')
  get(@UuidParam() id: string): Promise<Announcement> {
    return this.announcements.getPublished(id);
  }

  @ApiBearerAuth()
  @StaffOnly()
  @Post()
  create(@User() user: CurrentUser, @Body() dto: CreateAnnouncementDto): Promise<Announcement> {
    return this.announcements.create(user, dto);
  }

  @ApiBearerAuth()
  @StaffOnly()
  @Patch(':id')
  update(@UuidParam() id: string, @Body() dto: UpdateAnnouncementDto): Promise<Announcement> {
    return this.announcements.update(id, dto);
  }

  @ApiBearerAuth()
  @StaffOnly()
  @Delete(':id')
  @HttpCode(204)
  delete(@UuidParam() id: string): Promise<void> {
    return this.announcements.delete(id);
  }
}

@Module({ controllers: [AnnouncementsController], providers: [AnnouncementsService] })
export class AnnouncementsModule {}
