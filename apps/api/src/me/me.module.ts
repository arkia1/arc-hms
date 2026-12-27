import type { Profile } from '@cms/shared';
import { Body, Controller, Get, Injectable, Module, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { type CurrentUser, User } from '../auth/current-user.js';
import { Trim } from '../common/transforms.js';
import { DatabaseService } from '../database/database.service.js';

export class UpdateMeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(1, 120)
  fullName?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  @Matches(/^[+()\d\s-]*$/, { message: 'phone may only contain digits, spaces and + ( ) -' })
  phone?: string;
}

@Injectable()
export class MeService {
  constructor(private readonly db: DatabaseService) {}

  async get(id: string): Promise<Profile> {
    const [row] = await this.db.query<Profile>(
      `select id, email, full_name as "fullName", phone, role from public.profiles where id = $1`,
      [id],
    );
    return row!;
  }

  async update(id: string, dto: UpdateMeDto): Promise<Profile> {
    await this.db.query(
      `update public.profiles
          set full_name = coalesce($2, full_name),
              phone = case when $3::text is null then phone else nullif($3, '') end
        where id = $1`,
      [id, dto.fullName ?? null, dto.phone ?? null],
    );
    return this.get(id);
  }
}

@ApiTags('Profile')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private readonly me: MeService) {}

  @Get()
  get(@User() user: CurrentUser): Promise<Profile> {
    return this.me.get(user.id);
  }

  @Patch()
  update(@User() user: CurrentUser, @Body() dto: UpdateMeDto): Promise<Profile> {
    return this.me.update(user.id, dto);
  }
}

@Module({ controllers: [MeController], providers: [MeService] })
export class MeModule {}
