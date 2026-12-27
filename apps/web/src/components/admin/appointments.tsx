'use client';

import { type Appointment, APPOINTMENT_STATUSES, type Page } from '@cms/shared';
import { useSearchParams } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { toQuery } from '@/lib/api';
import { today } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useClinic } from '../clinic-context';
import { ErrorNotice } from '../feedback';
import { SelectField, TextField } from '../fields';
import { Pagination } from '../pagination';
import { Button, Empty, Loading, PageTitle, STATUS_LABEL } from '../ui';
import { AppointmentRow } from './appointment-row';

interface Filters {
  status: string;
  from: string;
  to: string;
  search: string;
}

export function Appointments() {
  const { timezone } = useClinic();
  const params = useSearchParams();
  const statusInUrl = APPOINTMENT_STATUSES.find((s) => s === params.get('status')) ?? '';
  // Opens on what is still to come.
  const start: Filters = { status: statusInUrl, from: today(timezone), to: '', search: '' };
  const [draft, setDraft] = useState(start);
  const [filters, setFilters] = useState(start);
  const [page, setPage] = useState(1);
  const list = useApi<Page<Appointment>>(
    `/appointments${toQuery({ ...filters, search: filters.search.trim(), page })}`,
  );

  function apply(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setFilters(draft);
  }
  const field = (name: keyof Filters) => ({
    name,
    value: draft[name],
    onChange: (event: { target: { value: string } }) =>
      setDraft((d) => ({ ...d, [name]: event.target.value })),
  });

  return (
    <>
      <PageTitle title="Appointments" />
      <form
        onSubmit={apply}
        aria-label="Filter appointments"
        className="card mb-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1.4fr_auto]"
      >
        <SelectField
          label="Status"
          options={[
            { value: '', label: 'All' },
            ...APPOINTMENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] })),
          ]}
          {...field('status')}
        />
        <TextField label="From" type="date" {...field('from')} />
        <TextField label="To" type="date" {...field('to')} />
        <TextField label="Client name or email" type="search" {...field('search')} />
        <Button type="submit">Show</Button>
      </form>
      {list.error ? (
        <ErrorNotice error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading label="Loading appointments" />
      ) : list.data.total === 0 ? (
        <div className="frame">
          <Empty title="No appointments match">
            <p>Change the filter, or clear the dates to see older ones.</p>
          </Empty>
        </div>
      ) : (
        <>
          <div className="frame">
            <p className="label caps border-b border-line pb-4 text-secondary" role="status">
              {list.data.total} {list.data.total === 1 ? 'appointment' : 'appointments'}
            </p>
            <ul className="divide-y divide-line">
              {list.data.items.map((a) => (
                <AppointmentRow key={a.id} appointment={a} onChanged={list.reload} />
              ))}
            </ul>
          </div>
          <Pagination page={list.data} onChange={setPage} />
        </>
      )}
    </>
  );
}
