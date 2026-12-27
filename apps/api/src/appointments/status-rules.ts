import type { AppointmentStatus, BookingRules, ErrorCode } from '@cms/shared';
import { checkCancelWindow } from './booking-rules.js';

/** BR-6: the status diagram. Rejected, cancelled, completed and no_show are final. */
const STAFF_CHANGES: Partial<Record<AppointmentStatus, readonly AppointmentStatus[]>> = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['cancelled', 'completed', 'no_show'],
};

const CLIENT_CHANGES: Partial<Record<AppointmentStatus, readonly AppointmentStatus[]>> = {
  pending: ['cancelled'],
  confirmed: ['cancelled'],
};

const NEEDS_REASON: readonly AppointmentStatus[] = ['rejected', 'cancelled'];
const ONLY_AFTER_START: readonly AppointmentStatus[] = ['completed', 'no_show'];

export interface StatusChange {
  actor: 'client' | 'staff';
  from: AppointmentStatus;
  to: AppointmentStatus;
  reason?: string | undefined;
  startsAt: Date;
  now: Date;
  rules: Pick<BookingRules, 'cancelWindowHours'>;
}

/** Returns the error code when the change is not allowed, or null when it is. */
export function checkStatusChange(change: StatusChange): ErrorCode | null {
  const { actor, from, to, reason, startsAt, now, rules } = change;

  if (actor === 'client') {
    // The only thing a client may ever ask for is a cancellation.
    if (to !== 'cancelled') return 'FORBIDDEN';
    if (!CLIENT_CHANGES[from]?.includes(to)) return 'INVALID_STATUS_CHANGE';
    return checkCancelWindow(startsAt, now, rules);
  }

  if (!STAFF_CHANGES[from]?.includes(to)) return 'INVALID_STATUS_CHANGE';
  if (NEEDS_REASON.includes(to) && !reason) return 'REASON_REQUIRED';
  if (ONLY_AFTER_START.includes(to) && now < startsAt) return 'INVALID_STATUS_CHANGE';
  return null;
}
