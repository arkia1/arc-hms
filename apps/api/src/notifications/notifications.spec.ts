import { createHmac } from 'node:crypto';
import { isValidSignature } from './auth-email.controller.js';
import { renderEmail } from './email-templates.js';
import { MAX_ATTEMPTS, retryDelaySeconds } from './email-worker.js';

const clinic = { name: 'Test Clinic', phone: '123', timezone: 'Asia/Famagusta' };

describe('email templates', () => {
  it('shows the time in the clinic time zone and the reason', () => {
    const email = renderEmail(
      'booking_rejected',
      {
        name: 'Deniz',
        serviceName: 'Check-up',
        startsAt: '2027-01-04T07:00:00.000Z',
        reason: 'The doctor is away',
      },
      clinic,
      'https://web.example',
    );
    expect(email.text).toContain('Check-up on Monday 4 January 2027 at 09:00');
    expect(email.text).toContain('Reason: The doctor is away');
    expect(email.html).toContain('https://web.example/book');
  });

  it('escapes text typed by people', () => {
    const { html } = renderEmail(
      'inquiry_reply',
      { name: '<script>alert(1)</script>', reference: 'INQ-1', message: 'a & b', reply: '"ok"' },
      clinic,
      'https://web.example',
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('a &amp; b');
  });
});

describe('email retries', () => {
  it('waits longer after every attempt and then gives up', () => {
    expect([1, 2, 3, 4].map(retryDelaySeconds)).toEqual([60, 120, 240, 480]);
    expect(retryDelaySeconds(MAX_ATTEMPTS)).toBeNull();
  });
});

describe('login email signature', () => {
  const secret = `v1,whsec_${Buffer.from('a-test-secret-of-32-characters!!').toString('base64')}`;
  const now = new Date('2027-01-01T00:00:00Z');
  const timestamp = String(now.getTime() / 1000);
  const body = Buffer.from('{"user":{}}');
  const sign = (id: string, ts: string) =>
    `v1,${createHmac('sha256', 'a-test-secret-of-32-characters!!').update(`${id}.${ts}.`).update(body).digest('base64')}`;

  it('accepts only an unchanged, recent, signed call', () => {
    const good = { id: 'm1', timestamp, signature: sign('m1', timestamp) };
    expect(isValidSignature(secret, good, body, now)).toBe(true);
    expect(isValidSignature(secret, good, Buffer.from('{}'), now)).toBe(false);
    expect(isValidSignature(secret, { ...good, id: 'm2' }, body, now)).toBe(false);
    expect(isValidSignature(secret, { ...good, signature: 'v1,AAAA' }, body, now)).toBe(false);
    expect(isValidSignature(secret, {}, body, now)).toBe(false);
    const old = String(now.getTime() / 1000 - 600);
    expect(
      isValidSignature(secret, { id: 'm1', timestamp: old, signature: sign('m1', old) }, body, now),
    ).toBe(false);
  });
});
