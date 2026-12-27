'use client';

import type { Dashboard as Data } from '@cms/shared';
import Link from 'next/link';
import { describeDay, formatDate, today } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useClinic } from '../clinic-context';
import { ErrorNotice } from '../feedback';
import { Empty, Loading } from '../ui';
import { AppointmentRow } from './appointment-row';

export function Dashboard() {
  const { timezone } = useClinic();
  const { data, error, reload } = useApi<Data>('/dashboard');
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <h1 className="mb-8">{describeDay(today(timezone))}</h1>
      <div className="grid gap-12 xl:grid-cols-2 xl:gap-14">
        <section>
          <h2 className="mb-3">
            Waiting for confirmation{data.pendingCount > 0 && ` (${data.pendingCount})`}
          </h2>
          {data.pending.length === 0 && <Empty title="No bookings are waiting" />}
          <ul>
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
        <section>
          <h2 className="mb-3">Visits today</h2>
          {data.today.length === 0 && <Empty title="No visits today" />}
          <ul>
            {data.today.map((a) => (
              <AppointmentRow key={a.id} appointment={a} onChanged={reload} timeOnly />
            ))}
          </ul>
        </section>
        <section>
          <h2 className="mb-3">
            New questions{data.openInquiryCount > 0 && ` (${data.openInquiryCount})`}
          </h2>
          {data.openInquiries.length === 0 && <Empty title="All questions are answered" />}
          <ul className="mb-3">
            {data.openInquiries.map((q) => (
              <li key={q.id} className="border-t border-line py-4">
                <p>
                  <strong>{q.name}</strong>, {formatDate(q.createdAt, timezone)}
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
    </>
  );
}
