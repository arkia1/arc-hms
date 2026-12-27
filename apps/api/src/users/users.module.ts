import { type Page, type Profile, type Role, ROLES } from '@cms/shared';
import { Body, Controller, Get, Injectable, Module, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { AdminOnly, type CurrentUser, User } from '../auth/current-user.js';
import { AppError } from '../common/app-error.js';
import { likePattern, offsetOf, PageQuery, toPage } from '../common/pagination.js';
import { Trim } from '../common/transforms.js';
import { UuidParam } from '../common/validation.js';
import { DatabaseService } from '../database/database.service.js';

export class ListUsersQuery extends PageQuery {
  @IsOptional() @IsIn(ROLES) role?: Role;
  /** Part of the name or email. */
  @IsOptional() @Trim() @IsString() @MaxLength(100) search?: string;
}

export class ChangeRoleDto {
  @IsIn(ROLES) role: Role;
}

const COLUMNS = 'id, email, full_name as "fullName", phone, role';

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  async list(query: ListUsersQuery): Promise<Page<Profile>> {
    const params = [query.role ?? null, query.search ? likePattern(query.search) : null];
    const where = `where ($1::text is null or role = $1)
      and ($2::text is null or full_name ilike $2 or email ilike $2)`;
    const [items, count] = await Promise.all([
      this.db.query<Profile>(
        `select ${COLUMNS} from public.profiles ${where} order by lower(full_name), email limit $3 offset $4`,
        [...params, query.pageSize, offsetOf(query)],
      ),
      this.db.query<{ total: number }>(
        `select count(*)::int as total from public.profiles ${where}`,
        params,
      ),
    ]);
    return toPage(items, count[0]!.total, query);
  }

  /** Because admins cannot change themselves, at least one admin always remains. */
  async changeRole(admin: CurrentUser, id: string, role: Role): Promise<Profile> {
    if (admin.id === id) throw new AppError('CANNOT_CHANGE_OWN_ROLE');
    const [row] = await this.db.query<Profile>(
      `update public.profiles set role = $2 where id = $1 returning ${COLUMNS}`,
      [id, role],
    );
    if (!row) throw new AppError('NOT_FOUND');
    return row;
  }
}

@ApiTags('Users')
@ApiBearerAuth()
@AdminOnly()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: ListUsersQuery): Promise<Page<Profile>> {
    return this.users.list(query);
  }

  @Patch(':id/role')
  changeRole(
    @User() admin: CurrentUser,
    @UuidParam() id: string,
    @Body() dto: ChangeRoleDto,
  ): Promise<Profile> {
    return this.users.changeRole(admin, id, dto.role);
  }
}

@Module({ controllers: [UsersController], providers: [UsersService] })
export class UsersModule {}
