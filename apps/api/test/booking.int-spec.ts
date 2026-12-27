import { createTestApp, type TestApp, type TestUser } from './setup/test-app.js';

let t: TestApp;
let client: TestUser;
let service: string;

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.close());
beforeEach(async () => {
  await t.reset();
  client = await t.createUser('client', 'Deniz Kaya');
  service = await t.createService();
});

const book = (user: TestUser, slotId: string, extra: object = {}) =>
  t.call('post', '/appointments', user).send({ slotId, serviceId: service, ...extra });
const count = async (table: string) =>
  (await t.db.query<{ n: number }>(`select count(*)::int as n from public.${table}`))[0]!.n;

describe('TC-02 book a free slot', () => {
  it('saves a pending booking with history and email, and takes the slot', async () => {
    const slot = await t.createSlot(48);
    const response = await book(client, slot, { note: '  Ground floor please  ' }).expect(201);

    expect(response.body).toMatchObject({
      status: 'pending',
      service: { id: service, name: 'Check-up' },
      note: 'Ground floor please',
      canCancel: true,
    });
    expect(response.body.client).toBeUndefined();

    const detail = await t.call('get', `/appointments/${response.body.id}`, client).expect(200);
    expect(detail.body.history).toMatchObject([{ fromStatus: null, toStatus: 'pending' }]);
    const emails = await t.db.query(
      'select template, recipient_email, status from public.notification_outbox',
    );
    expect(emails).toEqual([
      { template: 'booking_received', recipient_email: client.email, status: 'pending' },
    ]);

    const day = new Date(response.body.startsAt).toISOString().slice(0, 10);
    const free = await t.call('get', `/availability?from=${day}&to=${day}`).expect(200);
    expect(free.body).toEqual([]);
  });
});

describe('TC-03 invalid input', () => {
  it.each([
    ['a missing service', { serviceId: undefined }, 'serviceId'],
    ['a bad slot id', { slotId: 'not-a-uuid' }, 'slotId'],
    ['a note of 501 characters', { note: 'x'.repeat(501) }, 'note'],
    ['an unknown field', { role: 'admin' }, 'role'],
    ['a status chosen by the client', { status: 'confirmed' }, 'status'],
  ])('refuses %s with 400 and saves nothing', async (_name, change, field) => {
    const slot = await t.createSlot(48);
    const response = await book(client, slot, change).expect(400);
    expect(response.body).toEqual({
      code: 'VALIDATION_FAILED',
      message: expect.any(String),
      requestId: response.headers['x-request-id'],
      fields: [{ field, message: expect.any(String) }],
    });
    expect(await count('appointments')).toBe(0);
    expect(await count('notification_outbox')).toBe(0);
  });

  it('refuses broken JSON with 400', async () => {
    const response = await t
      .call('post', '/appointments', client)
      .set('Content-Type', 'application/json')
      .send('{"slotId":')
      .expect(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });

  it('answers 404 for a slot or service that does not exist', async () => {
    const missing = '00000000-0000-4000-8000-00000000ffff';
    await book(client, missing).expect(404);
    await book(client, await t.createSlot(48), { serviceId: missing }).expect(404);
  });
});

describe('TC-04 unavailable times', () => {
  it('answers 409 for a taken slot', async () => {
    const slot = await t.createSlot(48);
    await book(client, slot).expect(201);
    const response = await book(await t.createUser(), slot).expect(409);
    expect(response.body.code).toBe('SLOT_UNAVAILABLE');
  });

  it('answers 409 for a blocked slot', async () => {
    const slot = await t.createSlot(48);
    await t.db.query('update public.availability_slots set is_blocked = true');
    await book(client, slot).expect(409);
  });

  it('lets exactly 1 of 20 clients book the same slot at the same moment', async () => {
    const slot = await t.createSlot(48);
    const clients = await Promise.all(Array.from({ length: 20 }, () => t.createUser()));
    const responses = await Promise.all(clients.map((c) => book(c, slot)));

    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([201, ...Array(19).fill(409)]);
    expect(
      responses.filter((r) => r.status === 409).every((r) => r.body.code === 'SLOT_UNAVAILABLE'),
    ).toBe(true);
    expect(await count('appointments')).toBe(1);
    expect(await count('appointment_events')).toBe(1);
    expect(await count('notification_outbox')).toBe(1);
  });

  it('is protected by the database even without the API checks', async () => {
    const slot = await t.createSlot(48);
    const insert = () =>
      t.db.query(
        'insert into public.appointments (client_id, slot_id, service_id) values ($1, $2, $3)',
        [client.id, slot, service],
      );
    await insert();
    await expect(insert()).rejects.toMatchObject({
      code: '23505',
      constraint: 'appointments_one_active_per_slot',
    });
  });
});

describe('TC-05 booking rules through the API', () => {
  it.each([
    ['too soon', 1, 'BOOKING_TOO_SOON'],
    ['too far ahead', 61 * 24, 'BOOKING_TOO_FAR'],
    ['in the past', -2, 'BOOKING_TOO_SOON'],
  ])('answers 422 when the time is %s', async (_name, hours, code) => {
    const response = await book(client, await t.createSlot(hours)).expect(422);
    expect(response.body.code).toBe(code);
  });

  it('allows 3 upcoming bookings, even when 6 are sent at the same moment', async () => {
    const slots = await Promise.all([30, 31, 32, 33, 34, 35].map((h) => t.createSlot(h)));
    const responses = await Promise.all(slots.map((slot) => book(client, slot)));
    expect(responses.map((r) => r.status).sort()).toEqual([201, 201, 201, 422, 422, 422]);
    expect(responses.find((r) => r.status === 422)!.body.code).toBe('BOOKING_LIMIT_REACHED');
  });

  it('does not count cancelled and past bookings', async () => {
    for (const [hours, status] of [
      [-5, 'confirmed'],
      [40, 'cancelled'],
      [41, 'pending'],
      [42, 'confirmed'],
    ] as const) {
      await t.db.query(
        `insert into public.appointments (client_id, slot_id, service_id, status) values ($1, $2, $3, $4)`,
        [client.id, await t.createSlot(hours), service, status],
      );
    }
    await book(client, await t.createSlot(50)).expect(201);
    await book(client, await t.createSlot(51)).expect(422);
  });

  it('refuses an inactive service', async () => {
    const inactive = await t.createService('Old service', false);
    const response = await book(client, await t.createSlot(48), { serviceId: inactive }).expect(
      422,
    );
    expect(response.body.code).toBe('SERVICE_INACTIVE');
  });
});

describe('TC-06 view and cancel', () => {
  const cancel = (user: TestUser, id: string) =>
    t.call('patch', `/appointments/${id}/status`, user).send({ status: 'cancelled' });

  it('shows clients only their own bookings', async () => {
    const other = await t.createUser('client', 'Somebody Else');
    const theirs = (await book(other, await t.createSlot(48)).expect(201)).body.id;
    const mine = (await book(client, await t.createSlot(49)).expect(201)).body.id;

    const list = await t.call('get', '/appointments?search=Else', client).expect(200);
    expect(list.body).toMatchObject({ total: 1, items: [{ id: mine }] });

    const response = await t.call('get', `/appointments/${theirs}`, client).expect(404);
    expect(response.body.code).toBe('NOT_FOUND');
    await cancel(client, theirs).expect(404);
  });

  it('cancels 48 hours before and frees the slot', async () => {
    const slot = await t.createSlot(48);
    const id = (await book(client, slot).expect(201)).body.id;
    const response = await cancel(client, id).expect(200);
    expect(response.body).toMatchObject({ status: 'cancelled', canCancel: false });
    await book(await t.createUser(), slot).expect(201);
  });

  it('refuses to cancel 12 hours before', async () => {
    const booked = await book(client, await t.createSlot(12)).expect(201);
    expect(booked.body.canCancel).toBe(false);
    const response = await cancel(client, booked.body.id).expect(422);
    expect(response.body.code).toBe('CANCEL_WINDOW_CLOSED');
  });

  it('does not let clients confirm their own booking', async () => {
    const id = (await book(client, await t.createSlot(48)).expect(201)).body.id;
    await t
      .call('patch', `/appointments/${id}/status`, client)
      .send({ status: 'confirmed' })
      .expect(403);
  });
});
