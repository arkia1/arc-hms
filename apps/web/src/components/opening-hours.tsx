'use client';

import { today, WEEKDAYS, weekdayOf } from '@/lib/time';
import { useClinic } from './clinic-context';

export function OpeningHoursTable() {
  const { openingHours, timezone } = useClinic();
  const current = weekdayOf(today(timezone));
  // The week starts on Monday.
  const week = [1, 2, 3, 4, 5, 6, 0].flatMap((d) => openingHours.filter((h) => h.weekday === d));
  return (
    <table className="w-full max-w-sm">
      <caption className="sr-only">Opening hours</caption>
      <tbody>
        {week.map((day) => (
          <tr
            key={day.weekday}
            className={day.weekday === current ? 'bg-lemon-soft font-bold' : undefined}
          >
            <th
              scope="row"
              className="border-b border-line px-2 py-1.5 text-left [font-weight:inherit]"
            >
              {WEEKDAYS[day.weekday]}
              {day.weekday === current && ' (today)'}
            </th>
            <td className="border-b border-line px-2 py-1.5 text-right">
              {day.isClosed ? 'Closed' : `${day.opensAt} to ${day.closesAt}`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
