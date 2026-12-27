import { type OpeningHours, SLOT_MINUTES } from '@cms/shared';
import { DateTime } from 'luxon';

export interface SlotTimes {
  startsAt: Date;
  endsAt: Date;
}

/**
 * Creates the 30-minute slots between two dates (both included) from the opening hours.
 * Opening hours are local times, so days with a clock change are handled by the time zone.
 */
export function generateSlots(
  from: string,
  to: string,
  openingHours: OpeningHours[],
  timezone: string,
  now: Date,
): SlotTimes[] {
  const slots: SlotTimes[] = [];
  const last = DateTime.fromISO(to, { zone: timezone }).startOf('day');
  let day = DateTime.fromISO(from, { zone: timezone }).startOf('day');

  for (; day <= last; day = day.plus({ days: 1 }).startOf('day')) {
    const hours = openingHours.find((h) => h.weekday === day.weekday % 7);
    if (!hours || hours.isClosed || !hours.opensAt || !hours.closesAt) continue;

    const closes = atTime(day, hours.closesAt);
    let start = atTime(day, hours.opensAt);
    for (;;) {
      const end = start.plus({ minutes: SLOT_MINUTES });
      if (end > closes) break;
      if (start.toMillis() > now.getTime()) {
        slots.push({ startsAt: start.toJSDate(), endsAt: end.toJSDate() });
      }
      start = end;
    }
  }
  return slots;
}

function atTime(day: DateTime, time: string): DateTime {
  const [hour, minute] = time.split(':').map(Number);
  return day.set({ hour, minute, second: 0, millisecond: 0 });
}
