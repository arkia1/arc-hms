'use client';

import { type GenerateSlotsResult, MAX_GENERATE_DAYS, type Slot } from '@cms/shared';
import Link from 'next/link';
import { useState } from 'react';
import { z } from 'zod';
import { api } from '@/lib/api';
import { addDays, dayOf, describeDay, formatDayTime, today, toInstant } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useForm } from '@/lib/use-form';
import { useClinic } from '../clinic-context';
import { Dialog } from '../dialog';
import { Diary } from '../diary';
import { ErrorNotice, useToast } from '../feedback';
import { TextField } from '../fields';
import { Button, PageTitle } from '../ui';

const rangeSchema = z
  .object({
    from: z.iso.date('Choose the first day.'),
    to: z.iso.date('Choose the last day.'),
  })
  .refine((v) => v.to >= v.from, { path: ['to'], message: 'The last day is before the first.' })
  .refine((v) => v.to < addDays(v.from, MAX_GENERATE_DAYS), {
    path: ['to'],
    message: `Choose at most ${MAX_GENERATE_DAYS} days.`,
  });

const slotSchema = z.object({
  date: z.iso.date('Choose a day.'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a time.'),
});

const isFree = (slot: Slot) => !slot.booking && !slot.isBlocked;

export function Slots() {
  const { timezone } = useClinic();
  const earliestDay = today(timezone);
  const [firstDay, setFirstDay] = useState(earliestDay);
  const [day, setDay] = useState(earliestDay);
  const [open, setOpen] = useState<{ slot: Slot; time: string } | null>(null);
  const slots = useApi<Slot[]>(`/slots?from=${firstDay}&to=${addDays(firstDay, 6)}`);

  function show(next: string) {
    setFirstDay(next);
    setDay(next);
  }

  return (
    <>
      <PageTitle title="Time slots">
        <p>Choose a slot to block or delete it.</p>
      </PageTitle>
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
        <div className="min-w-0">
          <Diary
            firstDay={firstDay}
            day={day}
            slots={slots.data}
            earliestDay={earliestDay}
            latestDay={addDays(earliestDay, 365)}
            countLabel="free"
            emptyText="No slots on this day yet."
            isCounted={isFree}
            onDayChange={setDay}
            onWeekChange={show}
            renderSlot={(slot, time) => (
              <button
                type="button"
                onClick={() => setOpen({ slot, time })}
                className={`h-full min-h-13 w-full rounded-control border px-2 py-1.5 text-left transition-colors ${
                  slot.booking
                    ? 'border-primary bg-primary text-white hover:bg-secondary'
                    : slot.isBlocked
                      ? 'border-dashed border-warning bg-warning-soft text-on-warning-soft'
                      : 'border-primary bg-surface text-primary hover:bg-tint'
                }`}
              >
                <span className="label block text-[0.85rem]">{time}</span>
                <span className="block truncate text-[0.9rem] leading-tight">
                  {slot.booking ? slot.booking.clientName : slot.isBlocked ? 'Blocked' : 'Free'}
                </span>
              </button>
            )}
          >
            {slots.error ? (
              <div className="py-4">
                <ErrorNotice error={slots.error} onRetry={slots.reload} />
              </div>
            ) : undefined}
          </Diary>
        </div>
        <div className="grid gap-6">
          <GenerateForm
            firstDay={earliestDay}
            onDone={(from) => {
              show(from);
              slots.reload();
            }}
          />
          <AddSlotForm
            firstDay={earliestDay}
            onDone={(date) => {
              show(date);
              slots.reload();
            }}
          />
        </div>
      </div>
      {open && (
        <SlotDialog
          {...open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null);
            slots.reload();
          }}
        />
      )}
    </>
  );
}

function GenerateForm({ firstDay, onDone }: { firstDay: string; onDone: (from: string) => void }) {
  const toast = useToast();
  const { form, field, submitting, failure } = useForm({
    schema: rangeSchema,
    initial: { from: firstDay, to: addDays(firstDay, 27) },
    onSubmit: async (range) => {
      const result = await api<GenerateSlotsResult>('/slots/generate', {
        method: 'POST',
        body: range,
      });
      toast(
        `${result.created} slots created` +
          (result.skipped > 0 ? `, ${result.skipped} were there already` : ''),
      );
      onDone(range.from);
    },
  });
  return (
    <section className="card">
      <h2>Fill the diary</h2>
      <p className="mt-1 mb-4 text-muted">
        Creates 30-minute slots inside the opening hours. Slots that exist already stay as they are.
      </p>
      <form {...form} aria-label="Fill the diary" className="grid gap-4">
        {failure !== null && <ErrorNotice error={failure} />}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <TextField label="First day" type="date" min={firstDay} {...field('from')} />
          <TextField label="Last day" type="date" min={firstDay} {...field('to')} />
        </div>
        <Button type="submit" busy={submitting && 'Creating…'} className="justify-self-start">
          Create slots
        </Button>
      </form>
    </section>
  );
}

function AddSlotForm({ firstDay, onDone }: { firstDay: string; onDone: (date: string) => void }) {
  const { timezone } = useClinic();
  const toast = useToast();
  const { form, field, submitting, failure } = useForm({
    schema: slotSchema,
    initial: { date: firstDay, time: '' },
    onSubmit: async ({ date, time }) => {
      const slot = await api<Slot>('/slots', {
        method: 'POST',
        body: { startsAt: toInstant(date, time, timezone) },
      });
      toast(`Slot added: ${formatDayTime(slot.startsAt, timezone)}`);
      onDone(dayOf(slot.startsAt, timezone));
    },
  });
  return (
    <section className="card">
      <h2>Add one slot</h2>
      <p className="mt-1 mb-4 text-muted">For example, an extra visit in the evening.</p>
      <form {...form} aria-label="Add one slot" className="grid gap-4">
        {failure !== null && <ErrorNotice error={failure} />}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <TextField label="Day" type="date" min={firstDay} {...field('date')} />
          <TextField label="Start time" type="time" step={300} {...field('time')} />
        </div>
        <Button
          type="submit"
          variant="secondary"
          busy={submitting && 'Adding…'}
          className="justify-self-start"
        >
          Add slot
        </Button>
      </form>
    </section>
  );
}

function SlotDialog({
  slot,
  time,
  onClose,
  onChanged,
}: {
  slot: Slot;
  time: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { timezone } = useClinic();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function run(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await work();
      toast(done);
      onChanged();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }
  const setBlocked = (isBlocked: boolean) =>
    run(
      () => api(`/slots/${slot.id}`, { method: 'PATCH', body: { isBlocked } }),
      isBlocked ? 'Slot blocked' : 'Slot is free again',
    );

  return (
    <Dialog title={`${describeDay(dayOf(slot.startsAt, timezone))}, ${time}`} onClose={onClose}>
      {slot.booking ? (
        <p>
          Booked by <strong>{slot.booking.clientName}</strong>. To free this time, cancel the
          booking in{' '}
          <Link className="link" href="/admin/appointments">
            Appointments
          </Link>
          .
        </p>
      ) : (
        <p>
          {slot.isBlocked
            ? 'This time is blocked. Clients cannot see or book it.'
            : 'This time is free. Block it to hide it from clients for now, or delete it.'}
        </p>
      )}
      {error !== null && (
        <div className="mt-4">
          <ErrorNotice error={error} />
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        {!slot.booking && (
          <>
            <Button disabled={busy} onClick={() => void setBlocked(!slot.isBlocked)}>
              {slot.isBlocked ? 'Make it free' : 'Block slot'}
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                void run(() => api(`/slots/${slot.id}`, { method: 'DELETE' }), 'Slot deleted')
              }
            >
              Delete slot
            </Button>
          </>
        )}
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}
