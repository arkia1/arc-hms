'use client';

import type { Dashboard as Data } from '@cms/shared';
import Link from 'next/link';
import { describeDay, formatDate, today } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useClinic } from '../clinic-context';
import { ErrorNotice } from '../feedback';
import { Empty, Loading, PageTitle } from '../ui';
import { AppointmentRow } from './appointment-row';

export function Dashboard() {
  const { timezone } = useClinic();
  const { data, error, reload } = useApi<Data>('/dashboard');
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <PageTitle title={describeDay(today(timezone))} />
      <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr] lg:gap-8">
        <section className="frame">
          <h2 className="border-b border-line pb-4">
            Waiting for confirmation{data.pendingCount > 0 && ` (${data.pendingCount})`}
          </h2>
          {data.pending.length === 0 && <Empty title="No bookings are waiting" />}
          <ul className="divide-y divide-line">
            {data.pending.map((a) => (
              <AppointmentRow key={a.id} appointment={a} onChanged={reload} />
            ))}
          </ul>
          {data.pendingCount > data.pending.length && (
            <Link className="link" href="/admin/appointments?status=pending">
              See all {data.pendingCount}
            </Link>
          )}
        </section>
        <div className="grid gap-6">
          <section className="card">
            <h2 className="border-b border-line pb-4">Visits today</h2>
            {data.today.length === 0 && <Empty title="No visits today" />}
            <ul className="divide-y divide-line">
              {data.today.map((a) => (
                <AppointmentRow key={a.id} appointment={a} onChanged={reload} timeOnly />
              ))}
            </ul>
          </section>
          <section className="card bg-linen">
            <h2 className="border-b border-line pb-4">
              New questions{data.openInquiryCount > 0 && ` (${data.openInquiryCount})`}
            </h2>
            {data.openInquiries.length === 0 && <Empty title="All questions are answered" />}
            <ul className="mb-3 divide-y divide-line">
              {data.openInquiries.map((q) => (
                <li key={q.id} className="py-4">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <strong className="font-semibold text-primary">{q.name}</strong>{' '}
                    <span className="label text-secondary">
                      {formatDate(q.createdAt, timezone)}
                    </span>
                  </p>
                  <p className="mt-1 line-clamp-2 break-words text-muted">{q.message}</p>
                </li>
              ))}
            </ul>
            {data.openInquiryCount > 0 && (
              <Link className="link" href="/admin/inquiries">
                Answer questions
              </Link>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
