import nodemailer from 'nodemailer';
import { ENV, type Env } from '../config/env.js';
import type { EmailContent } from './email-templates.js';

export interface MailMessage extends EmailContent {
  to: string;
}

/** The outside email service. Tests replace this with a fake one. */
export abstract class MailTransport {
  /** False: no email service is set up yet, so emails wait in the queue. */
  abstract readonly enabled: boolean;
  abstract send(message: MailMessage): Promise<void>;
}

const TIMEOUT_MS = 8_000;

class SmtpTransport extends MailTransport {
  readonly enabled = true;
  private readonly smtp;

  constructor(private readonly env: Env) {
    super();
    this.smtp = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: false,
      connectionTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.smtp.sendMail({ from: this.env.MAIL_FROM, ...message });
  }
}

/** Resend over HTTPS, because Railway's Hobby plan blocks SMTP. */
class ResendTransport extends MailTransport {
  readonly enabled = true;

  constructor(private readonly env: Env) {
    super();
  }

  async send(message: MailMessage): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: this.env.MAIL_FROM, ...message, to: [message.to] }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // The response text may repeat the recipient, so only the status is kept.
    if (!response.ok) throw new Error(`Resend answered ${response.status}`);
  }
}

class NoTransport extends MailTransport {
  readonly enabled = false;
  send(): Promise<void> {
    return Promise.reject(new Error('No email service is configured'));
  }
}

export const mailTransportProvider = {
  provide: MailTransport,
  inject: [ENV],
  useFactory: (env: Env): MailTransport => {
    if (env.MAIL_TRANSPORT === 'smtp') return new SmtpTransport(env);
    if (env.MAIL_TRANSPORT === 'resend') return new ResendTransport(env);
    return new NoTransport();
  },
};
