'use client';

import {
  type Appointment,
  bookingSchema,
  type ClinicService,
  type FreeSlot,
  NOTE_MAX_LENGTH,
} from '@cms/shared';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { formatDayTime, isDay } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useForm } from '@/lib/use-form';
import { useClinic } from './clinic-context';
import { ErrorNotice } from './feedback';
import { TextArea } from './fields';
import { TimePicker } from './time-picker';
import { Button, ButtonLink, Empty, Loading, Notice, PageTitle } from './ui';

/** One page, three questions: what for, when, and anything we should know. */
export function BookingFlow() {
  const { timezone } = useClinic();
  const router = useRouter();
  const search = useSearchParams();
  const dayInUrl = search.get('day');
  const day = isDay(dayInUrl) ? dayInUrl : undefined;
  const slotInUrl = search.get('slot');

  const services = useApi<ClinicService[]>('/services');
  const [serviceId, setServiceId] = useState(search.get('service') ?? '');
  const [picked, setPicked] = useState<FreeSlot | null>(null);
  // The time chosen on the home page, if it is still free.
  const fromUrl = useApi<FreeSlot[]>(
    slotInUrl && day ? `/availability?from=${day}&to=${day}` : null,
  );
  const slot = picked ?? fromUrl.data?.find((s) => s.id === slotInUrl) ?? null;
  const urlSlotGone = !!slotInUrl && !!fromUrl.data && !slot;

  const service = services.data?.find((s) => s.id === serviceId);
  const [missing, setMissing] = useState(false);
  // A new diary after "this time was just booked", so the taken time disappears.
  const [diaryVersion, setDiaryVersion] = useState(0);
  const [booked, setBooked] = useState<Appointment | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  const { form, field, submitting, failure } = useForm({
    schema: bookingSchema,
    initial: { note: '' },
    onSubmit: async ({ note }) => {
      if (!service || !slot) {
        setMissing(true);
        return;
      }
      try {
        const appointment = await api<Appointment>('/appointments', {
          method: 'POST',
          body: { slotId: slot.id, serviceId: service.id, ...(note ? { note } : {}) },
        });
        setBooked(appointment);
      } catch (error) {
        if (error instanceof ApiError && error.code === 'SLOT_UNAVAILABLE') {
          setPicked(null);
          fromUrl.reload();
          setDiaryVersion((v) => v + 1);
        }
        throw error;
      }
    },
  });

  useEffect(() => {
    if (!booked) return;
    window.scrollTo({ top: 0 });
    doneRef.current?.focus();
  }, [booked]);

  if (booked) {
    return (
      <div className="frame mx-auto max-w-3xl">
        <h1 ref={doneRef} tabIndex={-1} className="outline-none">
          We received your booking
        </h1>
        <p className="mt-4 text-lg">
          <strong>{booked.service.name}</strong> on{' '}
          <strong>{formatDayTime(booked.startsAt, timezone)}</strong>.
        </p>
        <p className="mt-2 text-lg">
          It is waiting for confirmation. We send you an email as soon as the clinic has checked it.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/appointments">See my appointments</ButtonLink>
          <Button variant="secondary" onClick={() => router.push('/')}>
            Go to the home page
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageTitle title="Book a visit" aside={<p className="note">We confirm by email</p>} />
      <form
        {...form}
        aria-label="Book a visit"
        className="grid items-start gap-10 lg:grid-cols-[2fr_1fr] lg:gap-8"
      >
        <div className="grid min-w-0 gap-10">
          <fieldset className="min-w-0">
            <legend className="mb-4 flex items-baseline gap-3 text-[1.45rem] leading-tight font-medium text-primary">
              <Step number={1} /> What is the visit for?
            </legend>
            {services.loading && <Loading label="Loading services" />}
            {services.error ? (
              <ErrorNotice error={services.error} onRetry={services.reload} />
            ) : (
              services.data?.length === 0 && <Empty title="No services can be booked right now" />
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {services.data?.map((s) => (
                <label
                  key={s.id}
                  className="flex items-start gap-3 rounded-control border border-line bg-card p-4 transition-colors hover:border-primary has-checked:border-primary has-checked:ring-1 has-checked:ring-primary"
                >
                  <input
                    type="radio"
                    name="service"
                    value={s.id}
                    checked={s.id === serviceId}
                    onChange={() => setServiceId(s.id)}
                    className="mt-1 size-5 shrink-0"
                  />
                  <span>
                    <span className="text-lg leading-snug font-semibold text-primary">
                      {s.name}
                    </span>
                    {s.description && (
                      <span className="block text-[0.95rem] text-muted">{s.description}</span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <section>
            <h2 className="mb-4 flex items-baseline gap-3">
              <Step number={2} /> Which time suits you?
            </h2>
            {urlSlotGone && (
              <div className="mb-4">
                <Notice tone="warning">
                  <p>The time you chose was just booked. Choose another one.</p>
                </Notice>
              </div>
            )}
            <TimePicker
              key={diaryVersion}
              selectedId={slot?.id}
              initialDay={day}
              onSelect={setPicked}
            />
          </section>

          <section>
            <h2 className="mb-4 flex items-baseline gap-3">
              <Step number={3} /> Anything we should know?
            </h2>
            <TextArea
              label="Note for the clinic"
              optional
              rows={3}
              hint={`For example, that you need a room on the ground floor. Please leave out medical details. At most ${NOTE_MAX_LENGTH} characters.`}
              {...field('note')}
            />
          </section>
        </div>

        <section className="card grid gap-4 lg:sticky lg:top-6" aria-label="Your booking">
          <h2 className="border-b border-line pb-4">Your booking</h2>
          <p className="text-lg" aria-live="polite">
            {service && slot ? (
              <>
                <strong>{service.name}</strong> on{' '}
                <strong>{formatDayTime(slot.startsAt, timezone)}</strong>
              </>
            ) : !service && !slot ? (
              'Choose a service and a time.'
            ) : service ? (
              'Choose a time.'
            ) : (
              'Choose what the visit is for.'
            )}
          </p>
          {missing && !(service && slot) && (
            <Notice tone="danger">
              <p>
                {!service && !slot
                  ? 'Choose a service and a time before you book.'
                  : !service
                    ? 'Choose what the visit is for before you book.'
                    : 'Choose a time before you book.'}
              </p>
            </Notice>
          )}
          {failure !== null && <ErrorNotice error={failure} />}
          <Button type="submit" busy={submitting && 'Booking…'} className="w-full">
            Book this visit
          </Button>
        </section>
      </form>
    </>
  );
}

function Step({ number }: { number: number }) {
  return (
    <span
      aria-hidden="true"
      className="label grid size-7 shrink-0 place-items-center self-center rounded-control border border-primary bg-card text-primary"
    >
      {number}
    </span>
  );
}
