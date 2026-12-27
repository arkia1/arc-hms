import type { ApiErrorBody, ErrorCode, FieldError } from '@cms/shared';
import { getAuthClient } from './auth-client';
import { API_URL } from './config';

/** NETWORK means there was no answer at all. */
export type ClientErrorCode = ErrorCode | 'NETWORK';

export class ApiError extends Error {
  constructor(
    readonly code: ClientErrorCode,
    readonly fields: FieldError[] = [],
    readonly requestId?: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

/** The one place that calls our API. In the browser it adds the login token, if there is one. */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  // Only on the web server; the browser never gets this key.
  if (process.env.API_SERVER_KEY) headers['X-Web-Server-Key'] = process.env.API_SERVER_KEY;
  const token = await currentToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      cache: 'no-store',
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError('NETWORK');
  }

  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T;

  const body = (await response.json().catch(() => null)) as Partial<ApiErrorBody> | null;
  throw new ApiError(body?.code ?? 'INTERNAL_ERROR', body?.fields, body?.requestId);
}

async function currentToken(): Promise<string | undefined> {
  if (typeof window === 'undefined') return undefined;
  const { data } = await getAuthClient().getSession();
  return data.session?.access_token;
}

/** Builds "?a=1&b=2" and leaves out empty values. */
export function toQuery(values: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}
