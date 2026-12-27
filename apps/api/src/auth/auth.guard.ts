import type { Role } from '@cms/shared';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../common/app-error.js';
import { DatabaseService } from '../database/database.service.js';
import { ACCESS_KEY, type AuthedRequest, type CurrentUser, ROLES_KEY } from './current-user.js';
import { TokenVerifier } from './token-verifier.js';

/** Step 1: who is calling? The role always comes from the database, never from the token. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenVerifier,
    private readonly db: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const access = this.reflector.getAllAndOverride<'public' | 'optional' | undefined>(ACCESS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (access === 'public') return true;

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      if (access === 'optional' && !request.headers.authorization) return true;
      throw new AppError('UNAUTHENTICATED');
    }

    const userId = await this.tokens.verify(token);
    const [user] = await this.db.query<CurrentUser>(
      'select id, email, role from public.profiles where id = $1',
      [userId],
    );
    if (!user) throw new AppError('UNAUTHENTICATED');
    request.user = user;
    return true;
  }
}

/** Step 2: is this role allowed here? */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!allowed) return true;
    const { user } = context.switchToHttp().getRequest<AuthedRequest>();
    if (!user) throw new AppError('UNAUTHENTICATED');
    if (!allowed.includes(user.role)) throw new AppError('FORBIDDEN');
    return true;
  }
}
