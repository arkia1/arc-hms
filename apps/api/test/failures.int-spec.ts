import { createHmac } from 'node:crypto';
import { createTestApp, type TestApp } from './setup/test-app.js';

const HOOK_KEY = 'a-test-secret-of-32-characters!!';

describe('TC-14 failures', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp({
      AUTH_PUBLIC_URL: 'https://auth.test',
      AUTH_HOOK_SECRET: `v1,whsec_${Buffer.from(HOOK_KEY).toString('base64')}`,
    });
  });
  afterAll(() => t.close());
  beforeEach(() => t.reset());

  const outbox = async () =>
    (
      await t.db.query<{ status: string; attempts: number; last_error: string | null }>(
        'select status, attempts, last_error from public.notification_outbox',
      )
    )[0]!;

  it('books while the email service is down, retries, then marks the email as failed', async () => {
    t.mail.down = true;
    const client = await t.createUser();
    const booking = { slotId: await t.createSlot(48), serviceId: await t.createService() };
    await t.call('post', '/appointments', client).send(booking).expect(201);

    expect(await t.worker.sendDue()).toBe(1);
    expect(await outbox()).toEqual({
      status: 'pending',
      attempts: 1,
      last_error: 'Email service is down',
    });
    // Not due yet, so nothing happens.
    expect(await t.worker.sendDue()).toBe(0);

    for (let i = 2; i <= 5; i += 1) {
      await t.db.query('update public.notification_outbox set next_attempt_at = now()');
      await t.worker.sendDue();
    }
    expect(await outbox()).toMatchObject({ status: 'failed', attempts: 5 });
  });

  it('delivers the email once the service is back', async () => {
    t.mail.down = true;
    const client = await t.createUser('client', 'Deniz Kaya');
    const booking = { slotId: await t.createSlot(48), serviceId: await t.createService() };
    await t.call('post', '/appointments', client).send(booking).expect(201);
    await t.worker.sendDue();
    t.mail.down = false;
    await t.db.query('update public.notification_outbox set next_attempt_at = now()');
    await Promise.all([t.worker.sendDue(), t.worker.sendDue()]);
    expect(t.mail.sent).toHaveLength(1);
    expect(t.mail.sent[0]).toMatchObject({ to: client.email, subject: 'We received your booking' });
    expect(await outbox()).toMatchObject({ status: 'sent', last_error: null });
  });

  it('saves nothing when a step inside the booking fails', async () => {
    const client = await t.createUser();
    const booking = { slotId: await t.createSlot(48), serviceId: await t.createService() };
    await t.db.query('alter table public.notification_outbox rename to outbox_gone');
    try {
      const response = await t.call('post', '/appointments', client).send(booking).expect(500);
      expect(response.body).toMatchObject({
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong.',
      });
    } finally {
      await t.db.query('alter table public.outbox_gone rename to notification_outbox');
    }
    const [rows] = await t.db.query<{ n: number }>(
      `select (select count(*) from public.appointments)::int
            + (select count(*) from public.appointment_events)::int as n`,
    );
    expect(rows!.n).toBe(0);
  });

  it('sends login emails only for signed calls from the login service', async () => {
    const body = JSON.stringify({
      user: { email: 'person@example.com', id: 'x' },
      email_data: {
        token_hash: 'hash&1',
        redirect_to: 'http://localhost:3000/reset-password',
        email_action_type: 'recovery',
      },
    });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac('sha256', HOOK_KEY)
      .update(`m1.${timestamp}.${body}`)
      .digest('base64');
    const call = (value: string) =>
      t
        .call('post', '/hooks/auth-email')
        .set({
          'Content-Type': 'application/json',
          'webhook-id': 'm1',
          'webhook-timestamp': timestamp,
          'webhook-signature': value,
        })
        .send(body);

    await call('v1,wrong').expect(401);
    expect(t.mail.sent).toHaveLength(0);
    await call(`v1,${signature}`).expect(200);
    expect(t.mail.sent[0]).toMatchObject({
      to: 'person@example.com',
      subject: 'Choose a new password',
    });
    expect(t.mail.sent[0]!.text).toContain('https://auth.test/verify?token=hash%261&type=recovery');
  });
});

describe('demo mode', () => {
  it('redirects booking emails to one inbox', async () => {
    const t = await createTestApp({ MAIL_REDIRECT_TO: 'owner@example.com' });
    try {
      await t.reset();
      const client = await t.createUser();
      const booking = { slotId: await t.createSlot(48), serviceId: await t.createService() };
      await t.call('post', '/appointments', client).send(booking).expect(201);
      await t.worker.sendDue();
      expect(t.mail.sent[0]).toMatchObject({
        to: 'owner@example.com',
        subject: `[Demo, for ${client.email}] We received your booking`,
      });
    } finally {
      await t.close();
    }
  });
});

describe('TC-14 database down', () => {
  it('answers 503 in the shared format', async () => {
    // Nothing listens on this port.
    const t = await createTestApp({ DATABASE_URL: 'postgresql://x:x@127.0.0.1:9/none' });
    try {
      for (const path of ['/health', '/clinic', '/availability?from=2030-01-01&to=2030-01-02']) {
        const response = await t.call('get', path).expect(503);
        expect(response.body).toMatchObject({ code: 'DATABASE_UNAVAILABLE' });
      }
      const token = await t.signToken('00000000-0000-4000-8000-000000000001');
      await t
        .call('post', '/appointments')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(503);
    } finally {
      await t.close();
    }
  });
});
