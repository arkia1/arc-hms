'use client';

import type { FreeSlot } from '@cms/shared';
import type { ReactNode } from 'react';
import {
  addDays,
  dayOf,
  dayParts,
  describeDay,
  formatTime,
  hourOf,
  minuteOf,
  weekdayOf,
} from '@/lib/time';
import { useClinic } from './clinic-context';
import { Button } from './ui';

/**
 * The clinic's diary page: day tabs on top, one ruled row per hour below, and two half-hour
 * places in every row. Clients book from it and staff manage their slots in it.
 */
export function Diary<S extends FreeSlot>({
  firstDay,
  day,
  slots,
  earliestDay,
  latestDay,
  countLabel,
  emptyText,
  isCounted = () => true,
  onDayChange,
  onWeekChange,
  renderSlot,
  children,
}: {
  firstDay: string;
  day: string;
  /** All slots of the shown week; undefined while they load. */
  slots: S[] | undefined;
  earliestDay: string;
  latestDay: string;
  /** For example "free": the tabs show how many counted slots a day has. */
  countLabel: string;
  /** Shown for a day without slots. */
  emptyText: string;
  isCounted?: (slot: S) => boolean;
  onDayChange: (day: string) => void;
  onWeekChange: (firstDay: string) => void;
  renderSlot: (slot: S, time: string) => ReactNode;
  /** Shown instead of the hours, for example an error. */
  children?: ReactNode;
}) {
  const { timezone, openingHours } = useClinic();
  const days = Array.from({ length: 7 }, (_, i) => addDays(firstDay, i));
  const slotsOf = (d: string) => (slots ?? []).filter((s) => dayOf(s.startsAt, timezone) === d);
  const daySlots = slotsOf(day);

  const open = openingHours.find((h) => h.weekday === weekdayOf(day));
  const hours = new Set(daySlots.map((s) => hourOf(s.startsAt, timezone)));
  if (open && !open.isClosed && open.opensAt && open.closesAt && daySlots.length > 0) {
    const last = Number(open.closesAt.slice(0, 2)) - (open.closesAt.endsWith(':00') ? 1 : 0);
    for (let h = Number(open.opensAt.slice(0, 2)); h <= last; h += 1) hours.add(h);
  }

  return (
    <div className="border-2 border-ink bg-white">
      <div className="flex items-center justify-between gap-2 bg-ink px-2 py-1.5 text-white sm:px-3">
        <WeekButton
          label="Previous week"
          disabled={firstDay <= earliestDay}
          onClick={() => {
            const previous = addDays(firstDay, -7);
            onWeekChange(previous < earliestDay ? earliestDay : previous);
          }}
        >
          Earlier
        </WeekButton>
        <p className="text-center font-bold" aria-live="polite">
          {describeDay(day)}
        </p>
        <WeekButton
          label="Next week"
          disabled={addDays(firstDay, 7) > latestDay}
          onClick={() => onWeekChange(addDays(firstDay, 7))}
        >
          Later
        </WeekButton>
      </div>

      <div
        className="grid grid-cols-7 border-b-2 border-ink"
        role="group"
        aria-label="Choose a day"
      >
        {days.map((d) => {
          const { weekday, number } = dayParts(d);
          const count = slotsOf(d).filter(isCounted).length;
          const outside = d > latestDay;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={d === day}
              aria-label={`${describeDay(d)}, ${slots ? `${count} ${countLabel}` : 'loading'}`}
              disabled={outside}
              onClick={() => onDayChange(d)}
              className={`relative flex min-h-16 flex-col items-center justify-center border-r border-line px-0.5 py-1.5 leading-tight last:border-r-0 focus-visible:z-10 disabled:bg-wash disabled:text-muted ${
                d === day ? 'bg-lemon' : 'hover:bg-lemon-soft'
              }`}
            >
              <span className="text-sm">{weekday}</span>
              <span className="text-xl font-extrabold">{number}</span>
              <span className="text-xs sm:text-sm">
                {!slots || outside ? '\u00a0' : count > 0 ? `${count} ${countLabel}` : 'none'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="min-h-64" aria-busy={!slots && !children}>
        {children ??
          (!slots ? (
            <p role="status" className="p-6 text-muted">
              Loading times…
            </p>
          ) : daySlots.length === 0 ? (
            <p className="p-6 text-muted">{emptyText}</p>
          ) : (
            <ol>
              {[...hours]
                .sort((a, b) => a - b)
                .map((hour) => (
                  <DiaryRow
                    key={hour}
                    hour={hour}
                    slots={daySlots.filter((s) => hourOf(s.startsAt, timezone) === hour)}
                    timezone={timezone}
                    renderSlot={renderSlot}
                  />
                ))}
            </ol>
          ))}
      </div>
    </div>
  );
}

function DiaryRow<S extends FreeSlot>({
  hour,
  slots,
  timezone,
  renderSlot,
}: {
  hour: number;
  slots: S[];
  timezone: string;
  renderSlot: (slot: S, time: string) => ReactNode;
}) {
  // Slots are 30 minutes long and never overlap, so each half hour holds at most one start.
  const halves = [
    slots.find((s) => minuteOf(s.startsAt, timezone) < 30),
    slots.find((s) => minuteOf(s.startsAt, timezone) >= 30),
  ];
  return (
    <li className="grid grid-cols-[3rem_1fr_1fr] items-stretch border-b border-line last:border-b-0 sm:grid-cols-[4rem_1fr_1fr]">
      <span
        aria-hidden="true"
        className="flex items-center justify-center border-r-2 border-cobalt/40 text-lg font-bold text-muted"
      >
        {String(hour).padStart(2, '0')}
      </span>
      {halves.map((slot, i) => (
        <div key={slot?.id ?? i} className="min-h-12 border-r border-line p-1 last:border-r-0">
          {slot && renderSlot(slot, formatTime(slot.startsAt, timezone))}
        </div>
      ))}
    </li>
  );
}

function WeekButton({
  label,
  children,
  ...rest
}: {
  label: string;
  children: ReactNode;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      small
      aria-label={label}
      className="border-transparent! bg-transparent! text-white! hover:underline focus-visible:outline-lemon! disabled:opacity-40!"
      {...rest}
    >
      {children}
    </Button>
  );
}
