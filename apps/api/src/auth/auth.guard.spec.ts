import { jest } from '@jest/globals';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { DatabaseService } from '../database/database.service.js';
import { AuthGuard, RolesGuard } from './auth.guard.js';
import { AdminOnly, OptionalAuth, Public, StaffOnly } from './current-user.js';
import type { TokenVerifier } from './token-verifier.js';

class Routes {
  @Public() open() {}
  @OptionalAuth() optional() {}
  @StaffOnly() staff() {}
  @AdminOnly() admin() {}
  plain() {}
}

function contextFor(route: keyof Routes, request: object): ExecutionContext {
  return {
    getHandler: () => Routes.prototype[route],
    getClass: () => Routes,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('AuthGuard', () => {
  const user = { id: 'u1', email: 'a@example.com', role: 'client' };
  const verify = jest.fn(async (_token: string) => 'u1');
  const query = jest.fn(async () => [user] as object[]);
  const guard = new AuthGuard(
    new Reflector(),
    { verify } as unknown as TokenVerifier,
    { query } as unknown as DatabaseService,
  );
  beforeEach(() => jest.clearAllMocks());

  it('lets public routes through without looking at a token', async () => {
    await expect(guard.canActivate(contextFor('open', { headers: {} }))).resolves.toBe(true);
    expect(verify).not.toHaveBeenCalled();
  });

  it.each([undefined, 'Bearer', 'Basic abc', ''])(
    'refuses the header %p',
    async (authorization) => {
      await expect(
        guard.canActivate(contextFor('plain', { headers: { authorization } })),
      ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    },
  );

  it('puts the user from the database on the request', async () => {
    const request = { headers: { authorization: 'Bearer token' } };
    await guard.canActivate(contextFor('plain', request));
    expect(request).toMatchObject({ user });
  });

  it('refuses a valid token without a profile', async () => {
    query.mockResolvedValueOnce([]);
    await expect(
      guard.canActivate(contextFor('plain', { headers: { authorization: 'Bearer token' } })),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('treats a token as optional only when none is sent', async () => {
    await expect(guard.canActivate(contextFor('optional', { headers: {} }))).resolves.toBe(true);
    await expect(
      guard.canActivate(contextFor('optional', { headers: { authorization: 'nonsense' } })),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());
  const as = (role: string, route: keyof Routes) => () =>
    guard.canActivate(contextFor(route, { user: { role } }));

  it('allows staff and admin on staff routes, and only admin on admin routes', () => {
    expect(as('staff', 'staff')()).toBe(true);
    expect(as('admin', 'staff')()).toBe(true);
    expect(as('admin', 'admin')()).toBe(true);
    expect(as('client', 'staff')).toThrow(expect.objectContaining({ code: 'FORBIDDEN' }));
    expect(as('staff', 'admin')).toThrow(expect.objectContaining({ code: 'FORBIDDEN' }));
  });
});
