import { getAuthClient } from './auth-client';
import { authErrorMessage } from './messages';

/** A problem with login, already written as a sentence for people. */
export class LoginError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'LoginError';
  }
}

type AuthResult = { error: { code?: string | undefined; status?: number | undefined } | null };

async function check<T extends AuthResult>(call: Promise<T>): Promise<T> {
  const result = await call;
  if (result.error) throw new LoginError(authErrorMessage(result.error), result.error.code);
  return result;
}

const page = (path: string) => `${window.location.origin}${path}`;

export const logIn = (email: string, password: string) =>
  check(getAuthClient().signInWithPassword({ email, password }));

/** Returns true when the person is logged in at once, false when they must confirm first. */
export async function signUp(
  values: { email: string; password: string; fullName: string; phone: string },
  next: string,
): Promise<boolean> {
  const { data } = await check(
    getAuthClient().signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.fullName, phone: values.phone },
        emailRedirectTo: page(next),
      },
    }),
  );
  return !!data.session;
}

export const resendConfirmation = (email: string, next: string) =>
  check(
    getAuthClient().resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: page(next) },
    }),
  );

export const requestPasswordReset = (email: string) =>
  check(getAuthClient().resetPasswordForEmail(email, { redirectTo: page('/reset-password') }));

export const changePassword = (password: string) => check(getAuthClient().updateUser({ password }));
