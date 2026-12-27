'use client';

import type { FreeSlot } from '@cms/shared';
import { useState } from 'react';
import { addDays, dayOf, describeDay, today } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useClinic } from './clinic-context';
import { Diary } from './diary';
import { ErrorNotice } from './feedback';

/** The diary with the free times a client can book. */
export function TimePicker({
  selectedId,
  initialDay,
  onSelect,
}: {
  selectedId?: string | undefined;
  initialDay?: string | undefined;
  onSelect: (slot: FreeSlot, day: string) => void;
}) {
  const { timezone, maxAdvanceDays } = useClinic();
  const earliestDay = today(timezone);
  const latestDay = addDays(earliestDay, maxAdvanceDays);
  const startDay =
    initialDay && initialDay >= earliestDay && initialDay <= latestDay ? initialDay : earliestDay;

  const [firstDay, setFirstDay] = useState(startDay);
  const [chosenDay, setChosenDay] = useState<string | null>(initialDay ? startDay : null);
  const free = useApi<FreeSlot[]>(`/availability?from=${firstDay}&to=${addDays(firstDay, 6)}`);

  // Until somebody chooses a day, open the first one that has a free time.
  const firstFree = free.data?.[0] ? dayOf(free.data[0].startsAt, timezone) : firstDay;

  return (
    <Diary
      firstDay={firstDay}
      day={chosenDay ?? firstFree}
      slots={free.data}
      earliestDay={earliestDay}
      latestDay={latestDay}
      countLabel="free"
      emptyText="No free times on this day. Choose another day."
      onDayChange={setChosenDay}
      onWeekChange={(day) => {
        setFirstDay(day);
        setChosenDay(null);
      }}
      renderSlot={(slot, time) => (
        <button
          type="button"
          aria-pressed={slot.id === selectedId}
          aria-label={`${time}, ${describeDay(dayOf(slot.startsAt, timezone))}`}
          onClick={() => onSelect(slot, dayOf(slot.startsAt, timezone))}
          className={`label min-h-11 w-full rounded-control border border-primary text-[0.85rem] transition-colors ${
            slot.id === selectedId
              ? 'bg-primary text-white'
              : 'bg-surface text-primary hover:bg-primary hover:text-white'
          }`}
        >
          {time}
        </button>
      )}
    >
      {free.error ? (
        <div className="py-4">
          <ErrorNotice error={free.error} onRetry={free.reload} />
        </div>
      ) : undefined}
    </Diary>
  );
}
