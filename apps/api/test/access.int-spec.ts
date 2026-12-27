import type { Role } from '@cms/shared';
import { generateKeyPair } from 'jose';
import { createTestApp, type TestApp, type TestUser } from './setup/test-app.js';

let t: TestApp;
let users: Record<Role, TestUser>;
const id = '00000000-0000-4000-8000-00000000ffff';

beforeAll(async () => {
  t = await createTestApp();
  await t.reset();
  const [client, staff, admin] = await Promise.all([
    t.createUser('client'),
    t.createUser('staff'),
    t.createUser('admin'),
  ]);
  users = { client, staff, admin };
});
afterAll(() => t.close());

const ALL: Role[] = ['client', 'staff', 'admin'];
const STAFF: Role[] = ['staff', 'admin'];

/** Every protected endpoint and who may use it. */
const MATRIX: ['get' | 'post' | 'put' | 'patch' | 'delete', string, Role[]][] = [
  ['get', '/me', ALL],
  ['patch', '/me', ALL],
  ['post', '/appointments', ['client']],
  ['get', '/appointments', ALL],
  ['get', `/appointments/${id}`, ALL],
  ['patch', `/appointments/${id}/status`, ALL],
  ['get', '/inquiries', ALL],
  ['patch', `/inquiries/${id}`, STAFF],
  ['get', '/dashboard', STAFF],
  ['get', '/slots?from=2030-01-01&to=2030-01-02', STAFF],
  ['post', '/slots', STAFF],
  ['post', '/slots/generate', STAFF],
  ['patch', `/slots/${id}`, STAFF],
  ['delete', `/slots/${id}`, STAFF],
  ['get', '/announcements/manage', STAFF],
  ['post', '/announcements', STAFF],
  ['patch', `/announcements/${id}`, STAFF],
  ['delete', `/announcements/${id}`, STAFF],
  ['patch', '/clinic', ['admin']],
  ['put', '/clinic/opening-hours', ['admin']],
  ['get', '/services/manage', ['admin']],
  ['post', '/services', ['admin']],
  ['patch', `/services/${id}`, ['admin']],
  ['get', '/users', ['admin']],
  ['patch', `/users/${id}/role`, ['admin']],
];

describe('TC-13 access control', () => {
  it.each(MATRIX)('%s %s', async (method, path, allowed) => {
    const anonymous = await t.call(method, path).expect(401);
    expect(anonymous.body.code).toBe('UNAUTHENTICATED');
    for (const role of ALL) {
      const { status } = await t.call(method, path, users[role]);
      if (allowed.includes(role)) {
        expect([200, 201, 204, 400, 404]).toContain(status);
      } else {
        expect({ role, status }).toEqual({ role, status: 403 });
      }
    }
  });

  it('covers every route that is not public', () => {
    const router = t.app.getHttpAdapter().getInstance().router as {
      stack: { route?: { path: string; methods: Record<string, boolean> } }[];
    };
    const routes = router.stack.flatMap(({ route }) =>
      route?.path.startsWith('/api/v1/')
        ? Object.keys(route.methods).map((m) => `${m} ${route.path.replace('/api/v1', '')}`)
        : [],
    );
    const covered = new Set(
      MATRIX.map(([m, path]) => `${m} ${path.split('?')[0]!.replace(id, ':id')}`),
    );
    expect(routes.filter((route) => !covered.has(route)).sort()).toEqual([
      'get /announcements',
      'get /announcements/:id',
      'get /availability',
      'get /clinic',
      'get /health',
      'get /services',
      'post /hooks/auth-email',
      'post /inquiries',
    ]);
  });

  it('refuses tokens that are not from our own login service', async () => {
    const stranger = await generateKeyPair('ES256');
    const bad = [
      'not-a-token',
      await t.signToken(users.admin.id, { key: stranger.privateKey }),
      await t.signToken(users.admin.id, { issuer: 'https://other-project.example' }),
      await t.signToken(users.admin.id, { audience: 'anon' }),
      await t.signToken(users.admin.id, { expires: '-1m' }),
      await t.signToken(id),
    ];
    for (const token of bad) {
      await t.call('get', '/me').set('Authorization', `Bearer ${token}`).expect(401);
    }
  });

  it('lets only admins change roles, and never their own', async () => {
    const target = await t.createUser('client');
    const change = (user: TestUser, targetId: string, role: string) =>
      t.call('patch', `/users/${targetId}/role`, user).send({ role });
    await change(users.staff, target.id, 'admin').expect(403);
    const own = await change(users.admin, users.admin.id, 'client').expect(422);
    expect(own.body.code).toBe('CANNOT_CHANGE_OWN_ROLE');
    expect((await change(users.admin, target.id, 'staff').expect(200)).body.role).toBe('staff');
    // The new role counts immediately, with the same token.
    await t.call('get', '/dashboard', target).expect(200);
  });

  it('does not let anyone raise their own role', async () => {
    await t.call('patch', '/me', users.client).send({ role: 'admin' }).expect(400);
    const me = await t.call('patch', '/me', users.client).send({ fullName: 'New Name', phone: '' });
    expect(me.body).toMatchObject({ fullName: 'New Name', phone: null, role: 'client' });
  });

  it('allows other websites nothing (CORS)', async () => {
    const own = await t.call('get', '/health').set('Origin', 'http://localhost:3000').expect(200);
    expect(own.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const other = await t.call('get', '/health').set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('uses the shared error format for unknown routes', async () => {
    const response = await t.call('get', '/nothing-here').expect(404);
    expect(response.body).toEqual({
      code: 'NOT_FOUND',
      message: 'Not found.',
      requestId: response.headers['x-request-id'],
    });
  });
});
