import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  Controller,
  Headers,
  HttpCode,
  Inject,
  Logger,
  Post,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { Public } from '../auth/current-user.js';
import { ClinicRepository } from '../clinic/clinic.repository.js';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import { ENV, type Env } from '../config/env.js';
import { renderAuthEmail } from './email-templates.js';
import { MailTransport } from './mail-transport.js';

const MAX_AGE_SECONDS = 300;

const hookSchema = z.object({
  user: z.object({ email: z.string() }),
  email_data: z.object({
    token_hash: z.string().min(1),
    redirect_to: z.string().default(''),
    email_action_type: z.string(),
  }),
});

/** Checks the "Standard Webhooks" signature that Supabase Auth puts on every hook call. */
export function isValidSignature(
  secret: string,
  headers: { id?: string; timestamp?: string; signature?: string },
  body: Buffer,
  now: Date,
): boolean {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature) return false;
  const age = Math.abs(now.getTime() / 1000 - Number(timestamp));
  if (!(age <= MAX_AGE_SECONDS)) return false;

  const key = Buffer.from(secret.replace(/^v1,/, '').replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.`).update(body).digest();
  return signature.split(' ').some((entry) => {
    const [version, value = ''] = entry.split(',');
    const given = Buffer.from(value, 'base64');
    return version === 'v1' && given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/**
 * Live only. Supabase Auth normally sends its emails over SMTP, which Railway blocks,
 * so it calls this route instead. Only signed calls are accepted.
 */
@ApiExcludeController()
@Controller('hooks/auth-email')
export class AuthEmailController {
  private readonly logger = new Logger(AuthEmailController.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly transport: MailTransport,
    private readonly clinic: ClinicRepository,
    private readonly clock: Clock,
  ) {}

  @Public()
  @Post()
  @HttpCode(200)
  async send(
    @Req() request: RawBodyRequest<Request>,
    @Headers('webhook-id') id?: string,
    @Headers('webhook-timestamp') timestamp?: string,
    @Headers('webhook-signature') signature?: string,
  ): Promise<Record<string, never>> {
    const { AUTH_HOOK_SECRET: secret, AUTH_PUBLIC_URL: authUrl } = this.env;
    if (!secret || !authUrl) throw new AppError('NOT_FOUND');
    const headers = {
      ...(id ? { id } : {}),
      ...(timestamp ? { timestamp } : {}),
      ...(signature ? { signature } : {}),
    };
    if (!isValidSignature(secret, headers, request.rawBody ?? Buffer.alloc(0), this.clock.now())) {
      throw new AppError('UNAUTHENTICATED');
    }
    const parsed = hookSchema.safeParse(request.body);
    if (!parsed.success) throw new AppError('VALIDATION_FAILED');

    const { user, email_data: data } = parsed.data;
    const url = new URL(`${authUrl.replace(/\/$/, '')}/verify`);
    url.searchParams.set('token', data.token_hash);
    url.searchParams.set('type', data.email_action_type);
    url.searchParams.set('redirect_to', data.redirect_to || this.env.WEB_URL);

    try {
      const content = renderAuthEmail(
        data.email_action_type,
        url.toString(),
        await this.clinic.settings(),
      );
      // Never redirected to the demo inbox: this link gives access to the account.
      await this.transport.send({ ...content, to: user.email });
    } catch (error) {
      // Answering with an error would reveal whether an account exists.
      this.logger.warn(`Login email not sent: ${(error as Error).message}`);
    }
    return {};
  }
}
