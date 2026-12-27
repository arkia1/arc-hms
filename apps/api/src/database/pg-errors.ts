interface PgLikeError {
  code?: unknown;
  constraint?: unknown;
  message?: unknown;
}

export const PG = {
  uniqueViolation: '23505',
  foreignKeyViolation: '23503',
  exclusionViolation: '23P01',
} as const;

export function isPgError(error: unknown, code: string, constraint?: string): boolean {
  const e = error as PgLikeError | null;
  return e?.code === code && (constraint === undefined || e.constraint === constraint);
}

const CONNECTION_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'EPIPE',
  '57P01', // admin shutdown
  '57P02', // crash shutdown
  '57P03', // cannot connect now
  '53300', // too many connections
]);

/** True when the database could not be reached, as opposed to rejecting a query. */
export function isConnectionError(error: unknown): boolean {
  const e = error as (PgLikeError & { errors?: unknown[] }) | null;
  if (typeof e?.code === 'string' && (CONNECTION_CODES.has(e.code) || e.code.startsWith('08'))) {
    return true;
  }
  if (Array.isArray(e?.errors)) return e.errors.some(isConnectionError);
  return (
    typeof e?.message === 'string' &&
    /^(Connection terminated|timeout exceeded when trying to connect)/.test(e.message)
  );
}
