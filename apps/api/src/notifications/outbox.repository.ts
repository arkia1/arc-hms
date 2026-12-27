import { Injectable } from '@nestjs/common';
import type { Db } from '../database/database.service.js';
import type { EmailPayload, EmailTemplate } from './email-templates.js';

export interface OutboxEmail {
  id: string;
  template: EmailTemplate;
  recipient_email: string;
  payload: EmailPayload;
  attempts: number;
}

@Injectable()
export class OutboxRepository {
  /** Always called inside the transaction of the change that causes the email. */
  async add(
    email: { template: EmailTemplate; recipientEmail: string; payload: EmailPayload },
    tx: Db,
  ): Promise<void> {
    await tx.query(
      `insert into public.notification_outbox (template, recipient_email, payload)
       values ($1, $2, $3)`,
      [email.template, email.recipientEmail, JSON.stringify(email.payload)],
    );
  }

  /** Takes the oldest email that is due. "skip locked" keeps two workers off the same email. */
  async claimNext(tx: Db): Promise<OutboxEmail | undefined> {
    const [row] = await tx.query<OutboxEmail>(
      `select id, template, recipient_email, payload, attempts
         from public.notification_outbox
        where status = 'pending' and next_attempt_at <= now()
        order by next_attempt_at, created_at
        limit 1 for update skip locked`,
    );
    return row;
  }

  async markSent(id: string, tx: Db): Promise<void> {
    await tx.query(
      `update public.notification_outbox
          set status = 'sent', attempts = attempts + 1, sent_at = now(), last_error = null
        where id = $1`,
      [id],
    );
  }

  async markFailedAttempt(
    id: string,
    result: { error: string; retryInSeconds: number | null },
    tx: Db,
  ): Promise<void> {
    await tx.query(
      `update public.notification_outbox
          set attempts = attempts + 1, last_error = left($2, 300),
              status = case when $3::int is null then 'failed' else 'pending' end,
              next_attempt_at = now() + make_interval(secs => coalesce($3::int, 0))
        where id = $1`,
      [id, result.error, result.retryInSeconds],
    );
  }
}
