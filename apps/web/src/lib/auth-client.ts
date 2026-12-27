import { AuthClient } from '@supabase/auth-js';
import { AUTH_KEY, AUTH_URL } from './config';

let client: InstanceType<typeof AuthClient> | undefined;

/** Supabase Auth in the browser: sign-up, login, logout and passwords. Nothing else uses it. */
export function getAuthClient(): InstanceType<typeof AuthClient> {
  client ??= new AuthClient({
    url: AUTH_URL,
    headers: AUTH_KEY ? { apikey: AUTH_KEY } : {},
    storageKey: 'clinic-login',
    persistSession: true,
    autoRefreshToken: true,
    // Reads the login from links in verification and password emails.
    detectSessionInUrl: true,
  });
  return client;
}
