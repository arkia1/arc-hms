import { createTestApp } from './setup/test-app.js';

describe('general rate limit', () => {
  const key = 'k'.repeat(32);

  it('counts per address, but not the reads of our own web server', async () => {
    const t = await createTestApp({ RATE_LIMIT_PER_MINUTE: '3', WEB_SERVER_KEY: key });
    try {
      const read = (value?: string) => {
        const call = t.call('get', '/clinic');
        return value ? call.set('X-Web-Server-Key', value) : call;
      };
      for (let i = 0; i < 6; i += 1) await read(key).expect(200);
      for (let i = 0; i < 3; i += 1) await read().expect(200);
      expect((await read().expect(429)).body.code).toBe('RATE_LIMITED');
      await read('x'.repeat(32)).expect(429);
      await read(key).expect(200);
    } finally {
      await t.close();
    }
  });

  it('still counts what the web server sends to the contact form', async () => {
    const t = await createTestApp({ WEB_SERVER_KEY: key });
    try {
      await t.reset();
      const send = () =>
        t
          .call('post', '/inquiries')
          .set('X-Web-Server-Key', key)
          .send({ name: 'A', email: 'a@example.com', message: 'Hi' });
      for (let i = 0; i < 5; i += 1) await send().expect(201);
      await send().expect(429);
    } finally {
      await t.close();
    }
  });
});
