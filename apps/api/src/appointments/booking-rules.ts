import type { BookingRules, ErrorCode } from '@cms/shared';

/**
 * Booking rules BR-2 to BR-5 as small pure functions. Each returns the error code of the broken
 * rule, or null when the rule is met. BR-1 and BR-7 are enforced by the database.
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** The first and last start time that can be booked right now. */
export function bookingWindow(
  now: Date,
  rules: Pick<BookingRules, 'minLeadHours' | 'maxAdvanceDays'>,
): { earliest: Date; latest: Date } {
  return {
    earliest: new Date(now.getTime() + rules.minLeadHours * HOUR_MS),
    latest: new Date(now.getTime() + rules.maxAdvanceDays * DAY_MS),
  };
}

/** BR-2 (at least 2 h ahead) and BR-3 (at most 60 days ahead). */
export function checkBookingWindow(
  startsAt: Date,
  now: Date,
  rules: Pick<BookingRules, 'minLeadHours' | 'maxAdvanceDays'>,
): ErrorCode | null {
  const { earliest, latest } = bookingWindow(now, rules);
  // A clinic may set the lead time to 0, but a time that has started can never be booked.
  if (startsAt < earliest || startsAt <= now) return 'BOOKING_TOO_SOON';
  if (startsAt > latest) return 'BOOKING_TOO_FAR';
  return null;
}

/** BR-4: at most 3 upcoming bookings per client. */
export function checkBookingLimit(
  upcomingBookings: number,
  rules: Pick<BookingRules, 'maxActiveBookings'>,
): ErrorCode | null {
  return upcomingBookings >= rules.maxActiveBookings ? 'BOOKING_LIMIT_REACHED' : null;
}

/** BR-5: clients can cancel online until 24 h before the appointment. */
export function checkCancelWindow(
  startsAt: Date,
  now: Date,
  rules: Pick<BookingRules, 'cancelWindowHours'>,
): ErrorCode | null {
  const remaining = startsAt.getTime() - now.getTime();
  return remaining <= 0 || remaining < rules.cancelWindowHours * HOUR_MS
    ? 'CANCEL_WINDOW_CLOSED'
    : null;
}
