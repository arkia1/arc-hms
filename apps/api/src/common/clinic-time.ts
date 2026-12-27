import { DateTime } from 'luxon';

/** Turns calendar days in the clinic's time zone into an exact time range: [start, end). */
export function dayRange(from: string, to: string, timezone: string): { start: Date; end: Date } {
  const start = DateTime.fromISO(from, { zone: timezone }).startOf('day');
  const end = DateTime.fromISO(to, { zone: timezone }).startOf('day').plus({ days: 1 });
  return { start: start.toJSDate(), end: end.toJSDate() };
}

export function localDate(instant: Date, timezone: string): string {
  return DateTime.fromJSDate(instant, { zone: timezone }).toFormat('yyyy-MM-dd');
}

export function formatForEmail(instant: Date, timezone: string): string {
  return DateTime.fromJSDate(instant, { zone: timezone })
    .setLocale('en-GB')
    .toFormat("cccc d LLLL yyyy 'at' HH:mm");
}
