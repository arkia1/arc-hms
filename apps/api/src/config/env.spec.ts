import { loadEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:very-secret@localhost/db',
  AUTH_ISSUER: 'https://auth.example',
  AUTH_JWKS_URL: 'https://auth.example/keys',
  WEB_ORIGINS: 'https://a.example/, https://b.example',
  WEB_URL: 'https://a.example/',
};

describe('environment variables', () => {
  it('cleans up addresses and treats empty values as missing', () => {
    const env = loadEnv({ ...valid, MAIL_REDIRECT_TO: '' });
    expect(env.WEB_ORIGINS).toEqual(['https://a.example', 'https://b.example']);
    expect(env.WEB_URL).toBe('https://a.example');
    expect(env.MAIL_REDIRECT_TO).toBeUndefined();
  });

  it('names the wrong variables without showing any value', () => {
    const load = () => loadEnv({ ...valid, AUTH_ISSUER: 'nope', MAIL_TRANSPORT: 'resend' });
    expect(load).toThrow(/AUTH_ISSUER/);
    expect(load).not.toThrow(/very-secret/);
  });

  it('needs a Resend key when Resend is chosen', () => {
    expect(() => loadEnv({ ...valid, MAIL_TRANSPORT: 'resend' })).toThrow(/RESEND_API_KEY/);
  });
});
