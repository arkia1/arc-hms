'use client';

import type { Appointment, Page } from '@cms/shared';
import { useState } from 'react';
import { api } from '@/lib/api';
import { formatDayTime } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useClinic } from './clinic-context';
import { ConfirmDialog } from './dialog';
import { ErrorNotice, useToast } from './feedback';
import { Pagination } from './pagination';
import { Button, ButtonLink, Empty, Loading, StatusBadge } from './ui';

export function MyAppointments() {
  const clinic = useClinic();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const list = useApi<Page<Appointment>>(`/appointments?page=${page}&pageSize=20`);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);

  async function cancel(appointment: Appointment) {
    await api(`/appointments/${appointment.id}/status`, {
      method: 'PATCH',
      body: { status: 'cancelled' },
    });
    setCancelling(null);
    toast('Appointment cancelled');
    list.reload();
  }

  if (list.error) return <ErrorNotice error={list.error} onRetry={list.reload} />;
  if (!list.data) return <Loading label="Loading your appointments" />;
  if (list.data.total === 0) {
    return (
      <div className="frame">
        <Empty title="You have no appointments yet">
          <ButtonLink href="/book" className="mt-3">
            Book a visit
          </ButtonLink>
        </Empty>
      </div>
    );
  }

  return (
    <>
      <ul className="frame divide-y divide-line">
        {list.data.items.map((a) => {
          const active = a.status === 'pending' || a.status === 'confirmed';
          return (
            <li
              key={a.id}
              className="flex flex-col gap-3 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
            >
              <div>
                <h2 className="text-xl font-semibold">
                  {formatDayTime(a.startsAt, clinic.timezone)}
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg">
                  {a.service.name} <StatusBadge status={a.status} />
                </p>
                {a.note && <p className="mt-2 break-words text-muted">Your note: {a.note}</p>}
                {a.statusReason && (
                  <p className="mt-2 break-words">Reason from the clinic: {a.statusReason}</p>
                )}
              </div>
              {a.canCancel ? (
                <Button
                  small
                  variant="secondary"
                  className="self-start"
                  aria-label={`Cancel the visit on ${formatDayTime(a.startsAt, clinic.timezone)}`}
                  onClick={() => setCancelling(a)}
                >
                  Cancel visit
                </Button>
              ) : (
                active &&
                new Date(a.startsAt) > new Date() && (
                  <p className="max-w-56 text-[0.95rem] text-muted">
                    Too late to cancel online.{' '}
                    {clinic.phone ? `Call us on ${clinic.phone}.` : 'Please call us.'}
                  </p>
                )
              )}
            </li>
          );
        })}
      </ul>
      <Pagination page={list.data} onChange={setPage} />
      {cancelling && (
        <ConfirmDialog
          title="Cancel this visit?"
          confirmLabel="Cancel visit"
          busyLabel="Cancelling…"
          cancelLabel="Keep visit"
          onConfirm={() => cancel(cancelling)}
          onClose={() => setCancelling(null)}
        >
          <p>
            {cancelling.service.name} on {formatDayTime(cancelling.startsAt, clinic.timezone)}. The
            time becomes free for somebody else.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
