import { createTestApp, type TestApp, type TestUser } from './setup/test-app.js';

let t: TestApp;
let staff: TestUser;
let client: TestUser;
let service: string;

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.close());
beforeEach(async () => {
  await t.reset();
  [staff, client] = await Promise.all([
    t.createUser('staff', 'Selin Demir'),
    t.createUser('client', 'Deniz Kaya'),
  ]);
  service = await t.createService();
});

async function booking(hours: number, status = 'pending', user = client): Promise<string> {
  const [row] = await t.db.query<{ id: string }>(
    `insert into public.appointments (client_id, slot_id, service_id, status)
     values ($1, $2, $3, $4) returning id`,
    [user.id, await t.createSlot(hours), service, status],
  );
  return row!.id;
}
const change = (id: string, body: object) =>
  t.call('patch', `/appointments/${id}/status`, staff).send(body);
const emails = () =>
  t.db.query<{ template: string; payload: { reason?: string } }>(
    'select template, payload from public.notification_outbox order by created_at',
  );

describe('TC-07 booking management', () => {
  it('confirms a booking, writes history and queues an email', async () => {
    const id = await booking(48);
    const response = await change(id, { status: 'confirmed' }).expect(200);
    expect(response.body).toMatchObject({
      status: 'confirmed',
      client: { fullName: 'Deniz Kaya', email: client.email },
    });
    expect((await emails()).map((e) => e.template)).toEqual(['booking_confirmed']);
    const detail = await t.call('get', `/appointments/${id}`, staff).expect(200);
    expect(detail.body.history).toMatchObject([{ fromStatus: 'pending', toStatus: 'confirmed' }]);
  });

  it('needs a reason to reject, and shows it to the client', async () => {
    const id = await booking(48);
    const refused = await change(id, { status: 'rejected', reason: '   ' }).expect(400);
    expect(refused.body.code).toBe('REASON_REQUIRED');

    await change(id, { status: 'rejected', reason: 'The doctor is away' }).expect(200);
    const seen = await t.call('get', `/appointments/${id}`, client).expect(200);
    expect(seen.body).toMatchObject({ status: 'rejected', statusReason: 'The doctor is away' });
    expect((await emails())[0]).toMatchObject({
      template: 'booking_rejected',
      payload: { reason: 'The doctor is away' },
    });
  });

  it('refuses changes outside the status diagram', async () => {
    for (const [id, status] of [
      [await booking(48), 'completed'],
      [await booking(49, 'confirmed'), 'completed'],
      [await booking(50, 'cancelled'), 'confirmed'],
    ] as const) {
      const response = await change(id, { status }).expect(422);
      expect(response.body.code).toBe('INVALID_STATUS_CHANGE');
    }
    expect(await emails()).toEqual([]);
  });

  it('completes a visit after it started, without an email', async () => {
    await change(await booking(-1, 'confirmed'), { status: 'completed' }).expect(200);
    await change(await booking(-2, 'confirmed'), { status: 'no_show' }).expect(200);
    expect(await emails()).toEqual([]);
  });

  it('accepts only one of two changes made at the same moment', async () => {
    const id = await booking(48);
    const responses = await Promise.all([
      change(id, { status: 'confirmed' }),
      change(id, { status: 'rejected', reason: 'Full' }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 422]);
    expect(await emails()).toHaveLength(1);
  });

  it('filters the list by status, date and client', async () => {
    const other = await t.createUser('client', 'Robin 100% Kara');
    const first = await booking(30);
    await booking(80, 'confirmed');
    const third = await booking(130, 'pending', other);

    const ids = async (query: string) =>
      (await t.call('get', `/appointments?${query}`, staff).expect(200)).body.items.map(
        (a: { id: string }) => a.id,
      );
    expect(await ids('status=pending')).toEqual([first, third]);
    expect(await ids('search=robin')).toEqual([third]);
    expect(await ids('search=100%25')).toEqual([third]);
    const day = new Date(Date.now() + 30 * 3_600_000).toISOString().slice(0, 10);
    expect(await ids(`from=${day}&to=${day}`)).toEqual([first]);
    const page = await t.call('get', '/appointments?pageSize=2&page=2', staff).expect(200);
    expect(page.body).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(page.body.items).toHaveLength(1);
    await t.call('get', '/appointments?from=2027-02-31', staff).expect(400);
  });

  it('shows pending bookings and open questions on the dashboard', async () => {
    const id = await booking(48);
    await t.db.query(
      `insert into public.inquiries (reference, name, email, message) values ('INQ-1', 'A', 'a@example.com', 'Hi')`,
    );
    const response = await t.call('get', '/dashboard', staff).expect(200);
    expect(response.body).toMatchObject({
      pendingCount: 1,
      pending: [{ id }],
      openInquiryCount: 1,
      openInquiries: [{ reference: 'INQ-1' }],
    });
  });
});

describe('TC-08 time slots', () => {
  const start = new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000 + 72 * 3_600_000);
  const plus = (minutes: number) => new Date(start.getTime() + minutes * 60_000).toISOString();
  const create = (startsAt: string) => t.call('post', '/slots', staff).send({ startsAt });

  it('creates a slot and refuses an overlapping one', async () => {
    const created = await create(plus(0)).expect(201);
    expect(created.body).toMatchObject({ startsAt: plus(0), endsAt: plus(30), booking: null });
    const response = await create(plus(15)).expect(409);
    expect(response.body.code).toBe('SLOT_OVERLAP');
    await create(plus(30)).expect(201);
  });

  it('refuses a time in the past or without a time zone', async () => {
    await create('2020-01-01T09:00:00Z').expect(400);
    await create('2030-01-01T09:00:00').expect(400);
  });

  it('refuses to block or delete a booked slot', async () => {
    await booking(48);
    const [slot] = await t.db.query<{ id: string }>('select id from public.availability_slots');
    const blocked = await t
      .call('patch', `/slots/${slot!.id}`, staff)
      .send({ isBlocked: true })
      .expect(409);
    expect(blocked.body.code).toBe('SLOT_HAS_BOOKINGS');
    await t.call('delete', `/slots/${slot!.id}`, staff).expect(409);
  });

  it('keeps a slot whose booking was cancelled, but allows blocking it', async () => {
    await booking(48, 'cancelled');
    const [slot] = await t.db.query<{ id: string }>('select id from public.availability_slots');
    await t.call('delete', `/slots/${slot!.id}`, staff).expect(409);
    await t.call('patch', `/slots/${slot!.id}`, staff).send({ isBlocked: true }).expect(200);
  });

  it('blocks, unblocks and deletes a free slot', async () => {
    const { id } = (await create(plus(0)).expect(201)).body;
    const day = plus(0).slice(0, 10);
    const free = async () =>
      (await t.call('get', `/availability?from=${day}&to=${day}`).expect(200)).body.length;
    expect(await free()).toBe(1);
    await t.call('patch', `/slots/${id}`, staff).send({ isBlocked: true }).expect(200);
    expect(await free()).toBe(0);
    await t.call('patch', `/slots/${id}`, staff).send({ isBlocked: false }).expect(200);
    await t.call('delete', `/slots/${id}`, staff).expect(204);
    await t.call('delete', `/slots/${id}`, staff).expect(404);
  });

  it('generates slots from the opening hours and skips existing ones', async () => {
    const from = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const to = new Date(Date.now() + 13 * 86_400_000).toISOString().slice(0, 10);
    const generate = () => t.call('post', '/slots/generate', staff).send({ from, to }).expect(201);
    // Five open days of eight hours each.
    expect((await generate()).body).toEqual({ created: 80, skipped: 0 });
    expect((await generate()).body).toEqual({ created: 0, skipped: 80 });
    const list = await t.call('get', `/slots?from=${from}&to=${to}`, staff).expect(200);
    expect(list.body).toHaveLength(80);
  });

  it('refuses a range that is backwards or too long', async () => {
    const generate = (from: string, to: string) =>
      t.call('post', '/slots/generate', staff).send({ from, to });
    await generate('2030-01-10', '2030-01-09').expect(400);
    await generate('2030-01-01', '2030-12-31').expect(400);
  });
});

describe('availability', () => {
  it('shows only free, future slots inside the booking window', async () => {
    const wanted = await t.createSlot(3);
    await t.createSlot(1);
    await t.createSlot(-3);
    await t.createSlot(61 * 24);
    const day = (days: number) =>
      new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
    const near = await t.call('get', `/availability?from=${day(-1)}&to=${day(1)}`).expect(200);
    expect(near.body.map((s: { id: string }) => s.id)).toEqual([wanted]);
    const far = await t.call('get', `/availability?from=${day(55)}&to=${day(62)}`).expect(200);
    expect(far.body).toEqual([]);
  });
});
