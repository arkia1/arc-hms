import type { Clinic } from '@cms/shared';
import { ApiError, type ClientErrorCode } from './api';

type Context = Pick<
  Clinic,
  'phone' | 'minLeadHours' | 'maxAdvanceDays' | 'maxActiveBookings' | 'cancelWindowHours'
>;

const callUs = (clinic: Context) => (clinic.phone ? `call us on ${clinic.phone}` : 'call us');

const MESSAGES: Record<ClientErrorCode, (clinic: Context) => string> = {
  VALIDATION_FAILED: () => 'Some fields need another look.',
  REASON_REQUIRED: () => 'Enter a reason. The client will see it.',
  UNAUTHENTICATED: () => 'Your login has ended. Log in again to continue.',
  FORBIDDEN: () => 'Your account is not allowed to do this.',
  NOT_FOUND: () => 'We could not find this. It may have been removed.',
  SLOT_UNAVAILABLE: () => 'Sorry, this time was just booked. Choose another time.',
  SLOT_OVERLAP: () => 'There is already a slot at this time.',
  SLOT_HAS_BOOKINGS: () =>
    'This slot has bookings, now or in its history. Cancel the booking first, or block the slot.',
  SERVICE_NAME_TAKEN: () => 'There is already a service with this name.',
  BOOKING_TOO_SOON: (c) =>
    `Online booking closes ${c.minLeadHours} hours before a visit. Choose a later time or ${callUs(c)}.`,
  BOOKING_TOO_FAR: (c) => `You can book up to ${c.maxAdvanceDays} days ahead.`,
  BOOKING_LIMIT_REACHED: (c) =>
    `You already have ${c.maxActiveBookings} upcoming bookings, which is the most you can have at once.`,
  CANCEL_WINDOW_CLOSED: (c) =>
    `Online cancelling closes ${c.cancelWindowHours} hours before a visit. Please ${callUs(c)}.`,
  INVALID_STATUS_CHANGE: () => 'This was changed in the meantime. Reload to see the latest status.',
  SERVICE_INACTIVE: () => 'This service cannot be booked right now. Choose another one.',
  CANNOT_CHANGE_OWN_ROLE: () => 'You cannot change your own role. Ask another admin.',
  RATE_LIMITED: () => 'Too many attempts. Wait a while and try again.',
  DATABASE_UNAVAILABLE: () =>
    'The clinic system is not available right now. Try again in a minute.',
  AUTH_UNAVAILABLE: () => 'Login is not available right now. Try again in a minute.',
  INTERNAL_ERROR: () => 'Something went wrong on our side. Try again.',
  NETWORK: () => 'We could not reach the clinic system. Check your connection and try again.',
};

/** Turns any error into one sentence that says what happened and what to do. */
export function errorMessage(error: unknown, clinic: Context): string {
  const code = error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
  return (MESSAGES[code] ?? MESSAGES.INTERNAL_ERROR)(clinic);
}

/** Supabase Auth has its own error codes. */
export function authErrorMessage(error: {
  code?: string | undefined;
  status?: number | undefined;
}): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'The email address or password is not right.';
    case 'email_not_confirmed':
      return 'Confirm your email address first. The link is in the email we sent you.';
    case 'user_already_exists':
    case 'email_exists':
      return 'There is already an account with this email address. Log in instead.';
    case 'weak_password':
      return 'This password is too easy to guess. Choose a longer one.';
    case 'same_password':
      return 'Choose a password that is different from your current one.';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Check your email address.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Too many attempts. Wait a while and try again.';
    default:
      return !error.status
        ? 'We could not reach the login service. Check your connection and try again.'
        : 'Login did not work. Try again in a minute.';
  }
}
