/* eslint-disable no-console -- a command, not part of the server */
import { release } from './release.js';

/** Runs on Railway before every new version: node dist/release/run.js */
try {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing');
  await release({
    databaseUrl: process.env.DATABASE_URL,
    demoContent: process.env.DEMO_CONTENT === 'true',
    firstAdminEmail: process.env.FIRST_ADMIN_EMAIL,
    log: (message) => console.log(message),
  });
  console.log('Database is ready');
} catch (error) {
  console.error(`Release failed: ${(error as Error).message}`);
  process.exitCode = 1;
}
