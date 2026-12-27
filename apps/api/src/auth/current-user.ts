import type { Role } from '@cms/shared';
import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';

export interface CurrentUser {
  id: string;
  email: string;
  role: Role;
}

export type AuthedRequest = Request & { user?: CurrentUser };

export const isStaff = (user: CurrentUser): boolean =>
  user.role === 'staff' || user.role === 'admin';

/** The logged-in user. Undefined only on routes marked @Public() or @OptionalAuth(). */
export const User = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthedRequest>().user,
);

export const ACCESS_KEY = 'access';
export const ROLES_KEY = 'roles';

/** No token needed. Every route without this (or @OptionalAuth) requires a login. */
export const Public = () => SetMetadata(ACCESS_KEY, 'public');
/** Works without a token, but a token that is sent must be valid. */
export const OptionalAuth = () => SetMetadata(ACCESS_KEY, 'optional');
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const StaffOnly = () => Roles('staff', 'admin');
export const AdminOnly = () => Roles('admin');
