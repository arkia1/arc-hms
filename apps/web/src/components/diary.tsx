'use client';

import type { FreeSlot } from '@cms/shared';
import type { ReactNode } from 'react';
import { addDays, dayOf, dayParts, describeDay, formatTime, hourOf } from '@/lib/time';
import { useClinic } from './clinic-context';
import { Button } from './ui';

const PARTS = [
  { name: 'Morning', from: 0, to: 12 },
  { name: 'Afternoon', from: 12, to: 17 },
  { name: 'Evening', from: 17, to: 24 },
];

/**
 * The clinic's diary page: the days of a week on top, and the times of the chosen day below in
 * ruled rows. Clients book from it and staff manage their slots in it.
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
  /** Shown instead of the times, for example an error. */
  children?: ReactNode;
}) {
  const { timezone } = useClinic();
  const days = Array.from({ length: 7 }, (_, i) => addDays(firstDay, i));
  const slotsOf = (d: string) => (slots ?? []).filter((s) => dayOf(s.startsAt, timezone) === d);
  const daySlots = slotsOf(day);

  const total = (slots ?? []).filter(isCounted).length;

  return (
    <div className="frame">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line pb-4">
        <p className="text-[1.45rem] leading-tight font-medium text-primary" aria-live="polite">
          {describeDay(day)}
        </p>
        <div className="flex items-center gap-2">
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
          <WeekButton
            label="Next week"
            disabled={addDays(firstDay, 7) > latestDay}
            onClick={() => onWeekChange(addDays(firstDay, 7))}
          >
            Later
          </WeekButton>
        </div>
      </div>

      <div
        className="grid grid-cols-7 gap-1 border-b border-line py-4 sm:gap-2"
        role="group"
        aria-label="Choose a day"
      >
        {days.map((d) => {
          const { weekday, number } = dayParts(d);
          const count = slotsOf(d).filter(isCounted).length;
          const outside = d > latestDay;
          const chosen = d === day;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={chosen}
              aria-label={`${describeDay(d)}, ${slots ? `${count} ${countLabel}` : 'loading'}`}
              disabled={outside}
              onClick={() => onDayChange(d)}
              className={`flex min-h-18 flex-col items-center justify-center rounded-control border px-0.5 py-1.5 transition-colors disabled:border-transparent disabled:bg-transparent disabled:text-muted ${
                chosen
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-surface hover:border-primary hover:bg-tint'
              }`}
            >
              <span className="label caps">{weekday}</span>
              <span className="text-xl leading-tight font-medium">{number}</span>
              <span className="label text-[0.7rem] tracking-normal">
                {!slots || outside ? (
                  '\u00a0'
                ) : count > 0 ? (
                  <>
                    {count}
                    <span className="hidden sm:inline"> {countLabel}</span>
                  </>
                ) : (
                  '–'
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="min-h-56" aria-busy={!slots && !children}>
        {children ??
          (!slots ? (
            <p role="status" className="label py-6 text-muted">
              Loading times…
            </p>
          ) : daySlots.length === 0 ? (
            <p className="py-6 text-muted">{emptyText}</p>
          ) : (
            <ol className="divide-y divide-line">
              {PARTS.map(({ name, from, to }) => {
                const times = daySlots.filter((s) => {
                  const hour = hourOf(s.startsAt, timezone);
                  return hour >= from && hour < to;
                });
                if (times.length === 0) return null;
                return (
                  <li key={name} className="grid gap-3 py-4 sm:grid-cols-[7rem_1fr] sm:gap-4">
                    <div className="flex items-baseline justify-between gap-2 sm:block">
                      <h3>{name}</h3>
                      <p className="label text-secondary">
                        {times.filter(isCounted).length} {countLabel}
                      </p>
                    </div>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-2">
                      {times.map((slot) => (
                        <div key={slot.id}>
                          {renderSlot(slot, formatTime(slot.startsAt, timezone))}
                        </div>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ol>
          ))}
      </div>
      {slots && !children && (
        <p className="label caps border-t border-line pt-4 text-secondary">
          {total} {countLabel} in these 7 days
        </p>
      )}
    </div>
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
    <Button small variant="secondary" aria-label={label} {...rest}>
      {children}
    </Button>
  );
}
