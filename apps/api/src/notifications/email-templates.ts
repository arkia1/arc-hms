import type { ClinicSettings } from '../clinic/clinic.repository.js';
import { formatForEmail } from '../common/clinic-time.js';

export type EmailTemplate =
  | 'booking_received'
  | 'booking_confirmed'
  | 'booking_rejected'
  | 'booking_cancelled'
  | 'inquiry_reply';

export interface EmailPayload {
  name: string;
  serviceName?: string;
  startsAt?: string;
  reason?: string | null;
  reference?: string;
  message?: string;
  reply?: string;
}

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

interface Copy {
  subject: string;
  paragraphs: string[];
  link?: { label: string; url: string };
}

type EmailClinic = Pick<ClinicSettings, 'name' | 'phone' | 'timezone'>;

export function renderEmail(
  template: EmailTemplate,
  payload: EmailPayload,
  clinic: EmailClinic,
  webUrl: string,
): EmailContent {
  const { subject, paragraphs, link } = copyFor(template, payload, clinic, webUrl);
  return layout(clinic, subject, [`Hello ${payload.name || 'there'},`, ...paragraphs], link);
}

function copyFor(
  template: EmailTemplate,
  payload: EmailPayload,
  clinic: EmailClinic,
  webUrl: string,
): Copy {
  const visit = payload.startsAt
    ? `${payload.serviceName} on ${formatForEmail(new Date(payload.startsAt), clinic.timezone)}`
    : '';
  const reason = payload.reason ? [`Reason: ${payload.reason}`] : [];
  const myBookings = { label: 'See my appointments', url: `${webUrl}/appointments` };
  const bookAgain = { label: 'Choose another time', url: `${webUrl}/book` };

  switch (template) {
    case 'booking_received':
      return {
        subject: 'We received your booking',
        paragraphs: [
          `Your booking for ${visit} is waiting for confirmation.`,
          'We will email you as soon as our team has confirmed it.',
        ],
        link: myBookings,
      };
    case 'booking_confirmed':
      return {
        subject: 'Your appointment is confirmed',
        paragraphs: [`Your appointment is confirmed: ${visit}.`, 'We look forward to seeing you.'],
        link: myBookings,
      };
    case 'booking_rejected':
      return {
        subject: 'We could not confirm your booking',
        paragraphs: [`Unfortunately we could not confirm your booking for ${visit}.`, ...reason],
        link: bookAgain,
      };
    case 'booking_cancelled':
      return {
        subject: 'Your appointment is cancelled',
        paragraphs: [`Your appointment is cancelled: ${visit}.`, ...reason],
        link: bookAgain,
      };
    case 'inquiry_reply':
      return {
        subject: `Reply to your question ${payload.reference}`,
        paragraphs: [
          'Here is our reply to your question:',
          payload.reply ?? '',
          `Your question was: ${payload.message ?? ''}`,
        ],
      };
  }
}

export type AuthEmailType = 'signup' | 'recovery' | 'email_change' | 'magiclink' | 'invite';

/** Emails that Supabase Auth asks us to send in the live environment. */
export function renderAuthEmail(type: string, url: string, clinic: EmailClinic): EmailContent {
  const copy: Copy =
    type === 'recovery'
      ? {
          subject: 'Choose a new password',
          paragraphs: [
            'Use this link to choose a new password. It works for one hour.',
            'If you did not ask for this, you can ignore this email.',
          ],
          link: { label: 'Choose a new password', url },
        }
      : {
          subject: 'Confirm your email address',
          paragraphs: ['Use this link to confirm your email address. It works for one hour.'],
          link: { label: 'Confirm email address', url },
        };
  return layout(clinic, copy.subject, ['Hello,', ...copy.paragraphs], copy.link);
}

function layout(
  clinic: EmailClinic,
  subject: string,
  paragraphs: string[],
  link?: { label: string; url: string },
): EmailContent {
  const signature = [clinic.name, clinic.phone].filter(Boolean).join(' · ');
  const text = [
    ...paragraphs,
    ...(link ? [`${link.label}: ${link.url}`] : []),
    `-- \n${signature}`,
  ].join('\n\n');

  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#eef3f8;font-family:Arial,Helvetica,sans-serif;color:#1b2a41">
<div style="max-width:520px;margin:0 auto;padding:28px;background:#ffffff;border-radius:8px;font-size:16px;line-height:1.5">
${paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('\n')}
${link ? `<p style="margin:24px 0"><a href="${escapeHtml(link.url)}" style="display:inline-block;padding:12px 18px;background:#1f4fa3;color:#ffffff;text-decoration:none;border-radius:6px">${escapeHtml(link.label)}</a></p>` : ''}
<p style="margin:24px 0 0;font-size:14px;color:#4a5a73">${escapeHtml(signature)}</p>
</div></body></html>`;

  return { subject, text, html };
}

/** Names, reasons and questions are typed by people, so they are always escaped. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
