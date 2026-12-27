import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ClinicRepository } from '../clinic/clinic.repository.js';
import { ENV, type Env } from '../config/env.js';
import { DatabaseService } from '../database/database.service.js';
import { renderEmail } from './email-templates.js';
import { MailTransport } from './mail-transport.js';
import { OutboxRepository } from './outbox.repository.js';

const POLL_MS = 5_000;
export const MAX_ATTEMPTS = 5;

/** Waits 1, 2, 4 and 8 minutes between attempts, then gives up (null). */
export function retryDelaySeconds(attemptsMade: number): number | null {
  return attemptsMade >= MAX_ATTEMPTS ? null : 60 * 2 ** (attemptsMade - 1);
}

/** Sends queued emails in the background, so an email problem never blocks a booking. */
@Injectable()
export class EmailWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(EmailWorker.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | undefined;

  constructor(
    private readonly db: DatabaseService,
    private readonly outbox: OutboxRepository,
    private readonly transport: MailTransport,
    private readonly clinic: ClinicRepository,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onApplicationBootstrap(): void {
    if (this.env.NODE_ENV === 'test') return;
    if (!this.transport.enabled) {
      this.logger.warn('No email service is configured. Emails wait in the queue.');
      return;
    }
    this.timer = setInterval(() => this.tick(), POLL_MS);
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  private tick(): void {
    this.running ??= this.sendDue()
      .then(() => undefined)
      .catch((error: { code?: string }) =>
        this.logger.warn(`Email queue not processed (${error.code ?? 'unknown error'})`),
      )
      .finally(() => (this.running = undefined));
  }

  /** Sends every email that is due and returns how many attempts were made. */
  async sendDue(): Promise<number> {
    let handled = 0;
    while (await this.sendNext()) handled += 1;
    return handled;
  }

  private sendNext(): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const email = await this.outbox.claimNext(tx);
      if (!email) return false;
      try {
        const clinic = await this.clinic.settings(tx);
        const content = renderEmail(email.template, email.payload, clinic, this.env.WEB_URL);
        const redirect = this.env.MAIL_REDIRECT_TO;
        await this.transport.send({
          ...content,
          to: redirect ?? email.recipient_email,
          subject: redirect
            ? `[Demo, for ${email.recipient_email}] ${content.subject}`
            : content.subject,
        });
        await this.outbox.markSent(email.id, tx);
      } catch (error) {
        const attempts = email.attempts + 1;
        const retryInSeconds = retryDelaySeconds(attempts);
        await this.outbox.markFailedAttempt(
          email.id,
          { error: (error as Error).message, retryInSeconds },
          tx,
        );
        this.logger.warn(
          `Email ${email.id} attempt ${attempts} failed${retryInSeconds === null ? ', giving up' : ''}`,
        );
      }
      return true;
    });
  }
}
