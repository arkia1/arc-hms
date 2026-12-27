import { z } from 'zod';

const optional = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional();

const schema = z
  .object({
    PORT: z.coerce.number().int().default(4000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z.enum(['silent', 'error', 'warn', 'info', 'debug']).default('info'),
    DATABASE_URL: z.string().min(1),
    DATABASE_POOL_SIZE: z.coerce.number().int().min(2).default(10),
    AUTH_ISSUER: z.url(),
    AUTH_JWKS_URL: z.url(),
    WEB_ORIGINS: z.string().transform((v) =>
      v
        .split(',')
        .map((origin) => origin.trim().replace(/\/$/, ''))
        .filter(Boolean),
    ),
    WEB_URL: z.url().transform((v) => v.replace(/\/$/, '')),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(300),
    /** Shared with the web server only; see common/rate-limit.ts. */
    WEB_SERVER_KEY: optional.pipe(z.string().min(32).optional()),
    MAIL_TRANSPORT: z.enum(['smtp', 'resend', 'none']).default('none'),
    MAIL_FROM: z.string().default('Clinic <clinic@example.com>'),
    SMTP_HOST: z.string().default('127.0.0.1'),
    SMTP_PORT: z.coerce.number().int().default(54325),
    RESEND_API_KEY: optional,
    MAIL_REDIRECT_TO: optional,
    AUTH_PUBLIC_URL: optional,
    AUTH_HOOK_SECRET: optional,
  })
  .refine((env) => env.MAIL_TRANSPORT !== 'resend' || env.RESEND_API_KEY, {
    path: ['RESEND_API_KEY'],
    message: 'Required when MAIL_TRANSPORT is "resend"',
  });

export type Env = z.output<typeof schema>;

/** Injection token for the validated environment. */
export const ENV = Symbol('ENV');

/** Fails at startup, naming the variables but never printing their values. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n  ${problems.join('\n  ')}`);
  }
  return result.data;
}
