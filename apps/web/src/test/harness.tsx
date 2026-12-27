import type { ApiErrorBody, Clinic, Profile } from '@cms/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/components/auth-context';
import { ClinicProvider } from '@/components/clinic-context';
import { ToastProvider } from '@/components/feedback';

/**
 * Everything a component test needs: the real providers and the real API helper, with a fake
 * network and a fake login service behind them.
 */

export const clinic: Clinic = {
  name: 'Test Clinic',
  tagline: '',
  description: '',
  phone: '+90 111',
  email: '',
  address: '',
  timezone: 'UTC',
  minLeadHours: 2,
  maxAdvanceDays: 60,
  maxActiveBookings: 3,
  cancelWindowHours: 24,
  openingHours: Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    isClosed: false,
    opensAt: '09:00',
    closesAt: '17:00',
  })),
};

export const client: Profile = {
  id: 'u1',
  email: 'deniz@example.com',
  fullName: 'Deniz Kaya',
  phone: null,
  role: 'client',
};

/** What next/navigation returns; tests can change the search text and read the pushes. */
export const navigation = { search: '', path: '/', push: jest.fn(), replace: jest.fn() };

/** The fake login service. */
export const auth = {
  session: null as { user: { id: string }; access_token: string } | null,
  getSession: jest.fn(),
  onAuthStateChange: jest.fn(),
  signInWithPassword: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(),
  resend: jest.fn(),
  resetPasswordForEmail: jest.fn(),
  updateUser: jest.fn(),
};

type Reply = { status?: number; body?: unknown } | 'offline';
type Route = Reply | ((body: unknown) => Reply);

/** Requests that reached the fake API: "POST /appointments" and the body. */
export const calls: { request: string; body: unknown }[] = [];
let routes: Record<string, Route> = {};

export const apiError = (
  status: number,
  code: ApiErrorBody['code'],
  fields?: ApiErrorBody['fields'],
): Reply => ({
  status,
  body: { code, message: 'x', requestId: 'req-1', ...(fields && { fields }) },
});

/** Adds answers of the fake API. The query string is left out of the key. */
export const answer = (more: Record<string, Route>) => {
  routes = { ...routes, ...more };
};

export function resetHarness() {
  routes = {};
  calls.length = 0;
  navigation.search = '';
  jest.clearAllMocks();
  auth.session = null;
  auth.getSession.mockImplementation(async () => ({ data: { session: auth.session } }));
  auth.onAuthStateChange.mockImplementation((callback: (e: string, s: unknown) => void) => {
    callback('INITIAL_SESSION', auth.session);
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
  auth.signOut.mockResolvedValue({ error: null });

  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace('/api/v1', '');
    const request = `${init.method} ${path}`;
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ request, body });
    const route = routes[request];
    if (!route) throw new Error(`No fake answer for ${request}`);
    const reply = typeof route === 'function' ? route(body) : route;
    if (reply === 'offline') throw new TypeError('Failed to fetch');
    const status = reply.status ?? 200;
    return { ok: status < 400, status, json: async () => reply.body } as Response;
  }) as unknown as typeof fetch;
}

export function logInAs(profile: Profile) {
  auth.session = { user: { id: profile.id }, access_token: 'token' };
  answer({ 'GET /me': { body: profile } });
}

export function show(ui: ReactNode) {
  const user = userEvent.setup();
  render(
    <ClinicProvider clinic={clinic}>
      <AuthProvider>
        <ToastProvider>{ui}</ToastProvider>
      </AuthProvider>
    </ClinicProvider>,
  );
  return user;
}

export const button = (name: string | RegExp) => screen.getByRole('button', { name });
export const input = (name: string | RegExp) => screen.getByLabelText(name);
export const page = <T,>(items: T[]) => ({ items, total: items.length, page: 1, pageSize: 20 });
export const sent = (request: string) =>
  calls.filter((c) => c.request === request).map((c) => c.body);
