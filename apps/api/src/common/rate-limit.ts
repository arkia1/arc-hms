import { timingSafeEqual } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import type { ThrottlerModuleOptions } from '@nestjs/throttler';
import type { Request } from 'express';
import type { Env } from '../config/env.js';

export const WEB_SERVER_HEADER = 'x-web-server-key';

/**
 * Requests are counted per IP address. The web server builds pages for all visitors from a few
 * addresses, so together they would soon reach the limit of one visitor. It sends a secret key,
 * and its reads are not counted. Everything that changes data is always counted.
 */
export function rateLimitOptions(env: Env): ThrottlerModuleOptions {
  return {
    throttlers: [{ name: 'default', limit: env.RATE_LIMIT_PER_MINUTE, ttl: 60_000 }],
    skipIf: (context: ExecutionContext) => {
      const request = context.switchToHttp().getRequest<Request>();
      return (
        request.method === 'GET' && isSameKey(request.header(WEB_SERVER_HEADER), env.WEB_SERVER_KEY)
      );
    },
  };
}

function isSameKey(given: string | undefined, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}
