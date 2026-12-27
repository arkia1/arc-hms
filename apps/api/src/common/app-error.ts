import type { ErrorCode, FieldError } from '@cms/shared';

const HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  REASON_REQUIRED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SLOT_UNAVAILABLE: 409,
  SLOT_OVERLAP: 409,
  SLOT_HAS_BOOKINGS: 409,
  SERVICE_NAME_TAKEN: 409,
  BOOKING_TOO_SOON: 422,
  BOOKING_TOO_FAR: 422,
  BOOKING_LIMIT_REACHED: 422,
  CANCEL_WINDOW_CLOSED: 422,
  INVALID_STATUS_CHANGE: 422,
  SERVICE_INACTIVE: 422,
  CANNOT_CHANGE_OWN_ROLE: 422,
  RATE_LIMITED: 429,
  DATABASE_UNAVAILABLE: 503,
  AUTH_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  VALIDATION_FAILED: 'Some of the submitted data is not valid.',
  REASON_REQUIRED: 'A reason is required for this change.',
  UNAUTHENTICATED: 'You need to log in first.',
  FORBIDDEN: 'Your account is not allowed to do this.',
  NOT_FOUND: 'Not found.',
  SLOT_UNAVAILABLE: 'This time is no longer available.',
  SLOT_OVERLAP: 'This time overlaps an existing slot.',
  SLOT_HAS_BOOKINGS: 'This slot has bookings and cannot be changed.',
  SERVICE_NAME_TAKEN: 'A service with this name already exists.',
  BOOKING_TOO_SOON: 'This time is too soon to book online.',
  BOOKING_TOO_FAR: 'This time is too far ahead to book.',
  BOOKING_LIMIT_REACHED: 'The maximum number of upcoming bookings has been reached.',
  CANCEL_WINDOW_CLOSED: 'It is too late to cancel this booking online.',
  INVALID_STATUS_CHANGE: 'This status change is not allowed.',
  SERVICE_INACTIVE: 'This service cannot be booked at the moment.',
  CANNOT_CHANGE_OWN_ROLE: 'You cannot change your own role.',
  RATE_LIMITED: 'Too many requests. Please try again later.',
  DATABASE_UNAVAILABLE: 'The service is temporarily unavailable.',
  AUTH_UNAVAILABLE: 'Login is temporarily unavailable.',
  INTERNAL_ERROR: 'Something went wrong.',
};

/** The only error type our own code throws. The global filter turns it into a response. */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string = DEFAULT_MESSAGE[code],
    readonly fields?: FieldError[],
  ) {
    super(message);
    this.name = 'AppError';
    this.status = HTTP_STATUS[code];
  }
}
