'use client';

import { today, WEEKDAYS, weekdayOf } from '@/lib/time';
import { useClinic } from './clinic-context';

export function OpeningHoursTable() {
  const { openingHours, timezone } = useClinic();
  const current = weekdayOf(today(timezone));
  // The week starts on Monday.
  const week = [1, 2, 3, 4, 5, 6, 0].flatMap((d) => openingHours.filter((h) => h.weekday === d));
  return (
    <table className="w-full">
      <caption className="sr-only">Opening hours</caption>
      <tbody>
        {week.map((day) => (
          <tr
            key={day.weekday}
            className={day.weekday === current ? 'bg-tint font-semibold' : undefined}
          >
            <th
              scope="row"
              className="border-t border-line px-2 py-2 text-left [font-weight:inherit]"
            >
              {WEEKDAYS[day.weekday]}
              {day.weekday === current && ' (today)'}
            </th>
            <td
              className={`label border-t border-line px-2 py-2 text-right [font-weight:inherit] ${
                day.isClosed ? 'text-muted' : 'text-primary'
              }`}
            >
              {day.isClosed ? 'Closed' : `${day.opensAt} to ${day.closesAt}`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Today's opening hours in one line, for the top of the home page. */
export function OpenToday() {
  const { openingHours, timezone } = useClinic();
  const day = openingHours.find((h) => h.weekday === weekdayOf(today(timezone)));
  if (!day) return null;
  return (
    <p
      className={`label caps inline-flex items-center gap-2 rounded-control px-2 py-1 ${
        day.isClosed ? 'bg-tint text-ink' : 'bg-primary-soft text-on-primary-soft'
      }`}
    >
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${day.isClosed ? 'bg-muted' : 'bg-primary'}`}
      />
      {day.isClosed ? 'Closed today' : `Open today ${day.opensAt} to ${day.closesAt}`}
    </p>
  );
}
