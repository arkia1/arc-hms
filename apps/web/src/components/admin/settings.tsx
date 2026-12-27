'use client';

import {
  bookingRulesSchema,
  type Clinic,
  clinicSchema,
  type ClinicService,
  type OpeningHours,
  serviceSchema,
} from '@cms/shared';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { api } from '@/lib/api';
import { WEEKDAYS } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useForm } from '@/lib/use-form';
import { Dialog } from '../dialog';
import { ErrorNotice, useToast } from '../feedback';
import { TextArea, TextField } from '../fields';
import { RequireRole } from '../require-role';
import { Button, Empty, Loading, PageTitle } from '../ui';

export function Settings() {
  return <RequireRole roles={['admin']}>{() => <SettingsForms />}</RequireRole>;
}

function SettingsForms() {
  const clinic = useApi<Clinic>('/clinic');
  if (clinic.error) return <ErrorNotice error={clinic.error} onRetry={clinic.reload} />;
  if (!clinic.data) return <Loading />;
  return (
    <>
      <PageTitle title="Settings" />
      <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr] lg:gap-8">
        <div className="grid min-w-0 gap-6">
          <ClinicForm clinic={clinic.data} />
          <ServicesSection />
        </div>
        <div className="grid min-w-0 gap-6">
          <HoursForm initial={clinic.data.openingHours} />
          <RulesForm clinic={clinic.data} />
        </div>
      </div>
    </>
  );
}

/** Saves and then refreshes the name, phone number and hours shown around the site. */
function useSave() {
  const toast = useToast();
  const router = useRouter();
  return async (path: string, method: 'PATCH' | 'PUT', body: unknown, message: string) => {
    await api(path, { method, body });
    toast(message);
    router.refresh();
  };
}

function ClinicForm({ clinic }: { clinic: Clinic }) {
  const save = useSave();
  const { form, field, submitting, failure } = useForm({
    schema: clinicSchema,
    initial: {
      name: clinic.name,
      tagline: clinic.tagline,
      description: clinic.description,
      phone: clinic.phone,
      email: clinic.email,
      address: clinic.address,
    },
    onSubmit: (values) => save('/clinic', 'PATCH', values, 'Clinic information saved'),
  });
  return (
    <section className="frame">
      <h2 className="mb-5 border-b border-line pb-4">Clinic information</h2>
      <form {...form} aria-label="Clinic information" className="grid gap-5">
        {failure !== null && <ErrorNotice error={failure} />}
        <TextField label="Name" {...field('name')} />
        <TextField label="Short sentence" optional {...field('tagline')} />
        <TextArea label="Description" optional rows={4} {...field('description')} />
        <TextField label="Phone number" type="tel" optional {...field('phone')} />
        <TextField label="Email address" type="email" optional {...field('email')} />
        <TextField label="Address" optional {...field('address')} />
        <Button type="submit" busy={submitting && 'Saving…'} className="justify-self-start">
          Save information
        </Button>
      </form>
    </section>
  );
}

function RulesForm({ clinic }: { clinic: Clinic }) {
  const save = useSave();
  const { form, field, submitting, failure } = useForm({
    schema: bookingRulesSchema,
    initial: {
      minLeadHours: String(clinic.minLeadHours),
      maxAdvanceDays: String(clinic.maxAdvanceDays),
      maxActiveBookings: String(clinic.maxActiveBookings),
      cancelWindowHours: String(clinic.cancelWindowHours),
    },
    onSubmit: (values) => save('/clinic', 'PATCH', values, 'Booking rules saved'),
  });
  const number = { inputMode: 'numeric', className: 'max-w-28' } as const;
  return (
    <section className="card">
      <h2 className="mb-5 border-b border-line pb-4">Booking rules</h2>
      <form {...form} aria-label="Booking rules" className="grid gap-5">
        {failure !== null && <ErrorNotice error={failure} />}
        <TextField
          label="Book at least this many hours ahead"
          {...number}
          {...field('minLeadHours')}
        />
        <TextField
          label="Book at most this many days ahead"
          {...number}
          {...field('maxAdvanceDays')}
        />
        <TextField
          label="Upcoming bookings per client"
          {...number}
          {...field('maxActiveBookings')}
        />
        <TextField
          label="Cancel online until this many hours before"
          {...number}
          {...field('cancelWindowHours')}
        />
        <Button type="submit" busy={submitting && 'Saving…'} className="justify-self-start">
          Save rules
        </Button>
      </form>
    </section>
  );
}

function HoursForm({ initial }: { initial: OpeningHours[] }) {
  const save = useSave();
  const [days, setDays] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [wrongDay, setWrongDay] = useState<number | null>(null);

  const change = (weekday: number, values: Partial<OpeningHours>) =>
    setDays((all) => all.map((d) => (d.weekday === weekday ? { ...d, ...values } : d)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const wrong = days.find(
      (d) => !d.isClosed && (!d.opensAt || !d.closesAt || d.opensAt >= d.closesAt),
    );
    setWrongDay(wrong?.weekday ?? null);
    if (wrong) return;
    setBusy(true);
    setError(null);
    try {
      const body = {
        days: days.map((d) => (d.isClosed ? { ...d, opensAt: null, closesAt: null } : d)),
      };
      await save('/clinic/opening-hours', 'PUT', body, 'Opening hours saved');
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2 className="mb-1">Opening hours</h2>
      <p className="mb-4 text-muted">Used for new slots. Slots that exist already do not change.</p>
      <form onSubmit={submit} aria-label="Opening hours" noValidate>
        {error !== null && (
          <div className="mb-4">
            <ErrorNotice error={error} />
          </div>
        )}
        {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
          const day = days.find((d) => d.weekday === weekday);
          if (!day) return null;
          const name = WEEKDAYS[weekday]!;
          return (
            <fieldset
              key={weekday}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-t border-line py-2 sm:grid-cols-[6.5rem_auto_1fr] lg:grid-cols-[1fr_auto] xl:grid-cols-[5.5rem_auto_1fr] xl:gap-x-2"
            >
              <legend className="sr-only">{name}</legend>
              <span aria-hidden="true" className="font-semibold">
                {name}
              </span>
              <label className="flex min-h-10 items-center gap-2">
                <input
                  type="checkbox"
                  className="size-5"
                  checked={!day.isClosed}
                  onChange={(e) =>
                    change(
                      weekday,
                      e.target.checked
                        ? {
                            isClosed: false,
                            opensAt: day.opensAt ?? '09:00',
                            closesAt: day.closesAt ?? '17:00',
                          }
                        : { isClosed: true },
                    )
                  }
                />
                Open
              </label>
              {!day.isClosed && (
                <span className="col-span-2 flex min-w-0 items-center gap-2 sm:col-span-1 lg:col-span-2 xl:col-span-1">
                  <input
                    type="time"
                    className="control min-w-0 px-2"
                    aria-label={`${name} opens at`}
                    aria-invalid={wrongDay === weekday}
                    value={day.opensAt ?? ''}
                    onChange={(e) => change(weekday, { opensAt: e.target.value })}
                  />
                  to
                  <input
                    type="time"
                    className="control min-w-0 px-2"
                    aria-label={`${name} closes at`}
                    aria-invalid={wrongDay === weekday}
                    value={day.closesAt ?? ''}
                    onChange={(e) => change(weekday, { closesAt: e.target.value })}
                  />
                </span>
              )}
              {wrongDay === weekday && (
                <p role="alert" className="col-span-full font-semibold text-danger">
                  The closing time must be after the opening time.
                </p>
              )}
            </fieldset>
          );
        })}
        <Button type="submit" busy={busy && 'Saving…'} className="mt-5">
          Save hours
        </Button>
      </form>
    </section>
  );
}

function ServicesSection() {
  const toast = useToast();
  const services = useApi<ClinicService[]>('/services/manage');
  const [editing, setEditing] = useState<ClinicService | 'new' | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function setActive(service: ClinicService, isActive: boolean) {
    setError(null);
    try {
      await api(`/services/${service.id}`, { method: 'PATCH', body: { isActive } });
      toast(isActive ? 'Service can be booked again' : 'Service is hidden');
      services.reload();
    } catch (e) {
      setError(e);
    }
  }

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <h2>Services</h2>
        <Button small onClick={() => setEditing('new')}>
          Add service
        </Button>
      </div>
      {error !== null && <ErrorNotice error={error} />}
      {services.error ? (
        <ErrorNotice error={services.error} onRetry={services.reload} />
      ) : !services.data ? (
        <Loading />
      ) : services.data.length === 0 ? (
        <Empty title="No services yet">
          <p>Clients can book as soon as there is one.</p>
        </Empty>
      ) : (
        <ul className="divide-y divide-line">
          {services.data.map((s) => (
            <li key={s.id} className="grid gap-3 py-4 last:pb-0 sm:grid-cols-[1fr_auto] sm:gap-6">
              <div>
                <h3 className="break-words">
                  {s.name}
                  {!s.isActive && <span className="font-normal text-muted"> (hidden)</span>}
                </h3>
                {s.description && <p className="break-words text-muted">{s.description}</p>}
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <Button
                  small
                  variant="secondary"
                  aria-label={`Edit ${s.name}`}
                  onClick={() => setEditing(s)}
                >
                  Edit
                </Button>
                <Button
                  small
                  variant="quiet"
                  aria-label={`${s.isActive ? 'Hide' : 'Show'} ${s.name}`}
                  onClick={() => void setActive(s, !s.isActive)}
                >
                  {s.isActive ? 'Hide' : 'Show'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <ServiceDialog
          service={editing === 'new' ? null : editing}
          nextOrder={Math.min(
            1000,
            Math.max(0, ...(services.data ?? []).map((s) => s.sortOrder)) + 1,
          )}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast('Service saved');
            services.reload();
          }}
        />
      )}
    </section>
  );
}

function ServiceDialog({
  service,
  nextOrder,
  onClose,
  onSaved,
}: {
  service: ClinicService | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { form, field, submitting, failure } = useForm({
    schema: serviceSchema,
    initial: { name: service?.name ?? '', description: service?.description ?? '' },
    onSubmit: async (values) => {
      if (service) await api(`/services/${service.id}`, { method: 'PATCH', body: values });
      else await api('/services', { method: 'POST', body: { ...values, sortOrder: nextOrder } });
      onSaved();
    },
  });
  return (
    <Dialog title={service ? 'Edit service' : 'Add service'} onClose={onClose}>
      <form {...form} className="grid gap-5">
        {failure !== null && <ErrorNotice error={failure} />}
        <TextField label="Name" {...field('name')} />
        <TextArea label="Description" optional rows={3} {...field('description')} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={submitting && 'Saving…'}>
            Save service
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Go back
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
