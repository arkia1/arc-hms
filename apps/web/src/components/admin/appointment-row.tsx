'use client';

import {
  type Appointment,
  type AppointmentDetail,
  type AppointmentStatus,
  reasonSchema,
} from '@cms/shared';
import { useState } from 'react';
import { api } from '@/lib/api';
import { formatDayTime, formatTime } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useForm } from '@/lib/use-form';
import { useClinic } from '../clinic-context';
import { Dialog } from '../dialog';
import { ErrorNotice, useToast } from '../feedback';
import { TextArea } from '../fields';
import { Button, Loading, STATUS_LABEL, StatusBadge } from '../ui';

const DONE: Partial<Record<AppointmentStatus, string>> = {
  confirmed: 'Confirmed. The client gets an email.',
  rejected: 'Rejected. The client gets an email.',
  cancelled: 'Cancelled. The client gets an email.',
  completed: 'Marked as completed',
  no_show: 'Marked as did not attend',
};

/** One booking with the actions that are possible right now. */
export function AppointmentRow({
  appointment: a,
  onChanged,
  timeOnly = false,
}: {
  appointment: Appointment;
  onChanged: () => void;
  timeOnly?: boolean;
}) {
  const { timezone } = useClinic();
  const toast = useToast();
  const [busy, setBusy] = useState<AppointmentStatus | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [asking, setAsking] = useState<'rejected' | 'cancelled' | null>(null);
  const [details, setDetails] = useState(false);

  const started = new Date(a.startsAt) <= new Date();
  const when = formatDayTime(a.startsAt, timezone);
  const who = a.client?.fullName || a.client?.email || 'Client';

  async function change(status: AppointmentStatus, reason?: string) {
    await api(`/appointments/${a.id}/status`, {
      method: 'PATCH',
      body: { status, ...(reason ? { reason } : {}) },
    });
    toast(DONE[status] ?? 'Saved');
    onChanged();
  }

  async function changeNow(status: AppointmentStatus) {
    setBusy(status);
    setError(null);
    try {
      await change(status);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  const action = (status: AppointmentStatus, label: string, variant?: 'secondary') => (
    <Button
      small
      variant={variant ?? 'primary'}
      aria-label={`${label}: ${who}, ${when}`}
      disabled={busy !== null}
      busy={busy === status && 'Saving…'}
      onClick={() => void changeNow(status)}
    >
      {label}
    </Button>
  );
  const ask = (status: 'rejected' | 'cancelled', label: string) => (
    <Button
      small
      variant="secondary"
      aria-label={`${label}: ${who}, ${when}`}
      disabled={busy !== null}
      onClick={() => setAsking(status)}
    >
      {label}
    </Button>
  );

  return (
    <li className="@container py-5">
      <div className="grid gap-3 @2xl:grid-cols-[1fr_auto] @2xl:items-center @2xl:gap-8">
        <div>
          <h3 className="label flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.85rem]">
            {timeOnly ? formatTime(a.startsAt, timezone) : when} <StatusBadge status={a.status} />
          </h3>
          <p className="mt-2 text-lg leading-snug break-words">
            <strong className="font-semibold text-primary">{who}</strong>, {a.service.name}
          </p>
          {a.note && <p className="mt-1 break-words text-muted">Note: {a.note}</p>}
          {a.statusReason && (
            <p className="mt-1 break-words text-muted">Reason: {a.statusReason}</p>
          )}
        </div>
        <div className="flex flex-wrap items-start gap-2">
          {a.status === 'pending' && action('confirmed', 'Confirm')}
          {a.status === 'pending' && ask('rejected', 'Reject')}
          {a.status === 'confirmed' && started && action('completed', 'Completed')}
          {a.status === 'confirmed' && started && action('no_show', 'Did not attend', 'secondary')}
          {a.status === 'confirmed' && !started && ask('cancelled', 'Cancel')}
          <Button
            small
            variant="quiet"
            aria-label={`Details: ${who}, ${when}`}
            onClick={() => setDetails(true)}
          >
            Details
          </Button>
        </div>
        {error !== null && (
          <div className="@2xl:col-span-2">
            <ErrorNotice error={error} onRetry={onChanged} />
          </div>
        )}
      </div>
      {asking && (
        <ReasonDialog
          status={asking}
          summary={`${who}, ${a.service.name}, ${when}`}
          onSubmit={async (reason) => {
            await change(asking, reason);
            setAsking(null);
          }}
          onClose={() => setAsking(null)}
        />
      )}
      {details && <DetailsDialog id={a.id} onClose={() => setDetails(false)} />}
    </li>
  );
}

export function ReasonDialog({
  status,
  summary,
  onSubmit,
  onClose,
}: {
  status: 'rejected' | 'cancelled';
  summary: string;
  onSubmit: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const { form, field, submitting, failure } = useForm({
    schema: reasonSchema,
    initial: { reason: '' },
    onSubmit: ({ reason }) => onSubmit(reason),
  });
  const rejecting = status === 'rejected';
  return (
    <Dialog title={rejecting ? 'Reject this booking?' : 'Cancel this booking?'} onClose={onClose}>
      <p className="mb-4">{summary}</p>
      <form {...form} className="grid gap-5">
        {failure !== null && <ErrorNotice error={failure} />}
        <TextArea
          label="Reason"
          rows={3}
          hint="The client sees this in the email. Please leave out medical details."
          {...field('reason')}
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="danger" busy={submitting && 'Saving…'}>
            {rejecting ? 'Reject booking' : 'Cancel booking'}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Go back
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DetailsDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { timezone } = useClinic();
  const { data: a, error, reload } = useApi<AppointmentDetail>(`/appointments/${id}`);
  return (
    <Dialog title="Booking details" onClose={onClose}>
      {error ? <ErrorNotice error={error} onRetry={reload} /> : !a && <Loading />}
      {a && (
        <>
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-5 gap-y-2 break-words">
            <dt className="label caps text-secondary">Client</dt>
            <dd>{a.client?.fullName}</dd>
            <dt className="label caps text-secondary">Email</dt>
            <dd>
              <a className="link break-all" href={`mailto:${a.client?.email}`}>
                {a.client?.email}
              </a>
            </dd>
            <dt className="label caps text-secondary">Phone</dt>
            <dd>{a.client?.phone || 'Not given'}</dd>
            <dt className="label caps text-secondary">Service</dt>
            <dd>{a.service.name}</dd>
            <dt className="label caps text-secondary">Time</dt>
            <dd>{formatDayTime(a.startsAt, timezone)}</dd>
            {a.note && (
              <>
                <dt className="label caps text-secondary">Note</dt>
                <dd>{a.note}</dd>
              </>
            )}
          </dl>
          <h3 className="mt-5 mb-1">History</h3>
          <ol className="grid gap-1">
            {a.history.map((h) => (
              <li key={h.createdAt + h.toStatus}>
                {formatDayTime(h.createdAt, timezone)}:{' '}
                {h.fromStatus ? STATUS_LABEL[h.toStatus] : 'Booked'}
                {h.reason && ` (${h.reason})`}
              </li>
            ))}
          </ol>
        </>
      )}
      <Button variant="secondary" className="mt-5" onClick={onClose}>
        Close
      </Button>
    </Dialog>
  );
}
