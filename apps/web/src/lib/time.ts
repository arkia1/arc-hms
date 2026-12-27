import { DateTime } from 'luxon';

/** All times are shown in the clinic's time zone, wherever the visitor is. */

const LOCALE = 'en-GB';
const local = (iso: string, timezone: string) =>
  DateTime.fromISO(iso, { zone: timezone }).setLocale(LOCALE);

export const formatTime = (iso: string, tz: string) => local(iso, tz).toFormat('HH:mm');
export const formatDay = (iso: string, tz: string) => local(iso, tz).toFormat('cccc d LLLL');
export const formatShortDay = (iso: string, tz: string) => local(iso, tz).toFormat('ccc d LLL');
export const formatDate = (iso: string, tz: string) => local(iso, tz).toFormat('d LLLL yyyy');
export const formatDayTime = (iso: string, tz: string) =>
  local(iso, tz).toFormat("cccc d LLLL 'at' HH:mm");

/** "2027-01-04": the calendar day of a moment, in the clinic's time zone. */
export const dayOf = (iso: string, tz: string) => local(iso, tz).toFormat('yyyy-MM-dd');
export const hourOf = (iso: string, tz: string) => local(iso, tz).hour;
export const minuteOf = (iso: string, tz: string) => local(iso, tz).minute;
export const today = (tz: string) => DateTime.now().setZone(tz).toFormat('yyyy-MM-dd');

// Calendar days have no time zone of their own, so they are calculated in UTC.
const calendar = (day: string) => DateTime.fromISO(day, { zone: 'utc' }).setLocale(LOCALE);
export const addDays = (day: string, days: number) =>
  calendar(day).plus({ days }).toFormat('yyyy-MM-dd');
export const weekdayOf = (day: string) => calendar(day).weekday % 7;
export const describeDay = (day: string) => calendar(day).toFormat('cccc d LLLL');
export const isDay = (value: string | null): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && calendar(value).isValid;
export const dayParts = (day: string) => {
  const date = calendar(day);
  return {
    weekday: date.toFormat('ccc'),
    number: date.toFormat('d'),
    month: date.toFormat('LLL'),
  };
};

/** Turns a local day and time at the clinic into an exact moment. */
export const toInstant = (day: string, time: string, tz: string) =>
  DateTime.fromISO(`${day}T${time}`, { zone: tz }).toUTC().toISO()!;

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
