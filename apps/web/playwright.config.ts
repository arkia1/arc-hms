import { randomBytes } from 'node:crypto';
import { defineConfig } from '@playwright/test';

/**
 * Use cases in a real browser, against the built apps and the local Supabase stack.
 * The tests start their own servers on other ports, so a running "pnpm dev" is not disturbed.
 */
const API = 'http://localhost:4100/api/v1';
const WEB = 'http://localhost:3100';
const AUTH = 'http://127.0.0.1:54321/auth/v1';
const SERVER_KEY = randomBytes(24).toString('hex');
const web = {
  API_SERVER_KEY: SERVER_KEY,
  NEXT_DIST_DIR: '.next-e2e',
  NEXT_PUBLIC_API_URL: API,
  NEXT_PUBLIC_AUTH_URL: AUTH,
  // The public key of every local Supabase stack.
  NEXT_PUBLIC_AUTH_KEY: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
};

export default defineConfig({
  testDir: './e2e',
  globalTeardown: './e2e/teardown.ts',
  workers: 3,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB,
    // Google Chrome is on developer computers and on GitHub's runners already.
    channel: 'chrome',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node dist/main.js',
      cwd: '../api',
      url: `${API}/health`,
      env: {
        PORT: '4100',
        LOG_LEVEL: 'warn',
        DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
        AUTH_ISSUER: AUTH,
        AUTH_JWKS_URL: `${AUTH}/.well-known/jwks.json`,
        WEB_ORIGINS: WEB,
        WEB_URL: WEB,
        WEB_SERVER_KEY: SERVER_KEY,
        // All test browsers share one address.
        RATE_LIMIT_PER_MINUTE: '5000',
        MAIL_TRANSPORT: 'smtp',
      },
    },
    {
      command: 'pnpm exec next build && pnpm exec next start --port 3100',
      url: `${WEB}/login`,
      timeout: 180_000,
      env: web,
    },
  ],
});
