import { createTestApp, type TestApp, type TestUser } from './setup/test-app.js';

let t: TestApp;
let admin: TestUser;
let staff: TestUser;
let client: TestUser;

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.close());
beforeEach(async () => {
  await t.reset();
  [admin, staff, client] = await Promise.all([
    t.createUser('admin'),
    t.createUser('staff'),
    t.createUser('client'),
  ]);
});

describe('TC-09 clinic information', () => {
  it('is public, and only admins can change it', async () => {
    await t.call('patch', '/clinic', staff).send({ name: 'Hacked' }).expect(403);
    await t.call('patch', '/clinic', admin).send({ name: 'New name', minLeadHours: 4 }).expect(200);
    const response = await t.call('get', '/clinic').expect(200);
    expect(response.body).toMatchObject({ name: 'New name', minLeadHours: 4, maxAdvanceDays: 60 });
    expect(response.body.openingHours).toHaveLength(7);
    await t.call('patch', '/clinic', admin).send({ maxActiveBookings: 0 }).expect(400);
  });

  it('replaces the opening hours as a whole week', async () => {
    const { openingHours } = (await t.call('get', '/clinic').expect(200)).body;
    const put = (days: object[]) => t.call('put', '/clinic/opening-hours', admin).send({ days });
    const changed = openingHours.map((d: { weekday: number }) =>
      d.weekday === 6 ? { weekday: 6, isClosed: false, opensAt: '10:00', closesAt: '12:00' } : d,
    );
    const saved = await put(changed).expect(200);
    expect(saved.body.openingHours[6]).toEqual(changed[6]);
    await put(openingHours).expect(200);

    await put(openingHours.slice(1)).expect(400);
    const backwards = openingHours.map((d: { weekday: number }) =>
      d.weekday === 1 ? { ...d, opensAt: '17:00', closesAt: '09:00' } : d,
    );
    expect((await put(backwards).expect(400)).body.fields[0].field).toBe('days.1.closesAt');
  });

  it('manages services; inactive ones are hidden from the public', async () => {
    const create = (name: string) => t.call('post', '/services', admin).send({ name });
    const { id } = (await create('Vaccination').expect(201)).body;
    expect((await create('vaccination').expect(409)).body.code).toBe('SERVICE_NAME_TAKEN');
    await t.call('patch', `/services/${id}`, admin).send({ isActive: false }).expect(200);
    expect((await t.call('get', '/services').expect(200)).body).toEqual([]);
    expect((await t.call('get', '/services/manage', admin).expect(200)).body).toHaveLength(1);
    await t.call('get', '/services/manage', staff).expect(403);
  });
});

describe('TC-10 announcements', () => {
  it('shows only published news to the public', async () => {
    const created = await t
      .call('post', '/announcements', staff)
      .send({ title: 'Holiday', body: 'Closed on Monday' })
      .expect(201);
    const { id } = created.body;
    expect(created.body).toMatchObject({ status: 'draft', publishedAt: null });
    const visible = async () => (await t.call('get', '/announcements').expect(200)).body.total;
    const setStatus = (status: string) =>
      t.call('patch', `/announcements/${id}`, staff).send({ status }).expect(200);

    expect(await visible()).toBe(0);
    await t.call('get', `/announcements/${id}`).expect(404);

    const published = await setStatus('published');
    expect(await visible()).toBe(1);
    await t.call('get', `/announcements/${id}`).expect(200);

    await setStatus('archived');
    expect(await visible()).toBe(0);
    await t.call('get', `/announcements/${id}`).expect(404);

    const again = await setStatus('published');
    expect(again.body.publishedAt).toBe(published.body.publishedAt);
    expect((await t.call('get', '/announcements/manage', staff).expect(200)).body.total).toBe(1);
    await t.call('delete', `/announcements/${id}`, staff).expect(204);
    expect(await visible()).toBe(0);
  });

  it('needs a title', async () => {
    const response = await t
      .call('post', '/announcements', staff)
      .send({ title: '  ', body: 'Text' })
      .expect(400);
    expect(response.body.fields[0].field).toBe('title');
  });
});

describe('TC-12 answering questions', () => {
  const ask = (user?: TestUser) =>
    t
      .call('post', '/inquiries', user)
      .send({ name: 'Robin', email: 'robin@example.com', message: 'Is there parking?' });

  it('queues the reply as an email and shows it to a logged-in client', async () => {
    const { reference } = (await ask(client).expect(201)).body;
    const [question] = (await t.call('get', '/inquiries?status=open', staff).expect(200)).body
      .items;
    expect(question).toMatchObject({ reference, message: 'Is there parking?' });

    const answer = () =>
      t
        .call('patch', `/inquiries/${question.id}`, staff)
        .send({ reply: 'Yes, behind the clinic.' });
    expect((await answer().expect(200)).body.status).toBe('answered');
    await answer().expect(422);

    const mine = await t.call('get', '/inquiries', client).expect(200);
    expect(mine.body.items).toMatchObject([{ reference, reply: 'Yes, behind the clinic.' }]);

    await t.worker.sendDue();
    expect(t.mail.sent).toHaveLength(1);
    expect(t.mail.sent[0]).toMatchObject({
      to: 'robin@example.com',
      subject: `Reply to your question ${reference}`,
      text: expect.stringContaining('Yes, behind the clinic.'),
    });
  });

  it('keeps questions private to their sender', async () => {
    await ask().expect(201);
    expect((await t.call('get', '/inquiries', client).expect(200)).body.total).toBe(0);
    await t.call('get', '/inquiries').expect(401);
  });
});
