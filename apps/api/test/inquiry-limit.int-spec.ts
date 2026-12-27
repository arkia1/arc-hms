import { createTestApp, type TestApp } from './setup/test-app.js';

describe('TC-11 contact form limits', () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp();
    await t.reset();
  });
  afterEach(() => t.close());

  const question = { name: 'Robin', email: 'robin@example.com', message: 'Is there parking?' };
  const saved = async () =>
    (await t.db.query<{ n: number }>('select count(*)::int as n from public.inquiries'))[0]!.n;

  it('gives a reference number and refuses the 6th question in one hour', async () => {
    for (let i = 0; i < 5; i += 1) {
      const response = await t.call('post', '/inquiries').send(question).expect(201);
      expect(response.body.reference).toMatch(/^INQ-[A-Z2-9]{8}$/);
    }
    const response = await t.call('post', '/inquiries').send(question).expect(429);
    expect(response.body.code).toBe('RATE_LIMITED');
    expect(await saved()).toBe(5);
  });

  it('cannot be avoided with a made-up address header', async () => {
    for (let i = 0; i < 5; i += 1) {
      await t.call('post', '/inquiries').set('X-Forwarded-For', `10.0.0.${i}`).send(question);
    }
    await t
      .call('post', '/inquiries')
      .set('X-Forwarded-For', '10.0.0.9')
      .send(question)
      .expect(429);
  });

  it('ignores spam bots that fill in the hidden field', async () => {
    await t
      .call('post', '/inquiries')
      .send({ ...question, website: 'https://spam.example' })
      .expect(201);
    expect(await saved()).toBe(0);
  });
});
