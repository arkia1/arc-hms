/** Public settings. Next.js replaces these names at build time, so they must be written out. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
export const AUTH_URL = process.env.NEXT_PUBLIC_AUTH_URL ?? 'http://127.0.0.1:54321/auth/v1';
export const AUTH_KEY = process.env.NEXT_PUBLIC_AUTH_KEY ?? '';
