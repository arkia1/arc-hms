/** Every error code the API can return. The web app maps each one to a friendly message. */
export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'REASON_REQUIRED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'SLOT_UNAVAILABLE',
  'SLOT_OVERLAP',
  'SLOT_HAS_BOOKINGS',
  'SERVICE_NAME_TAKEN',
  'BOOKING_TOO_SOON',
  'BOOKING_TOO_FAR',
  'BOOKING_LIMIT_REACHED',
  'CANCEL_WINDOW_CLOSED',
  'INVALID_STATUS_CHANGE',
  'SERVICE_INACTIVE',
  'CANNOT_CHANGE_OWN_ROLE',
  'RATE_LIMITED',
  'DATABASE_UNAVAILABLE',
  'AUTH_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface FieldError {
  field: string;
  message: string;
}

/** The one error format used by every endpoint. */
export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  requestId: string;
  fields?: FieldError[];
}
