import { addDays, dayOf, formatDayTime, isDay, toInstant, weekdayOf } from './time';

const TZ = 'Asia/Famagusta';

describe('clinic time', () => {
  it('shows moments in the clinic time zone, in winter and in summer', () => {
    expect(formatDayTime('2027-01-04T07:00:00Z', TZ)).toBe('Monday 4 January at 09:00');
    expect(formatDayTime('2027-07-05T06:00:00Z', TZ)).toBe('Monday 5 July at 09:00');
    expect(dayOf('2027-01-04T23:00:00Z', TZ)).toBe('2027-01-05');
  });

  it('turns a clinic day and time into an exact moment', () => {
    expect(toInstant('2027-01-04', '09:00', TZ)).toBe('2027-01-04T07:00:00.000Z');
    expect(toInstant('2027-07-05', '09:00', TZ)).toBe('2027-07-05T06:00:00.000Z');
  });

  it('counts calendar days across a clock change', () => {
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
    expect(weekdayOf('2027-01-03')).toBe(0);
    expect(isDay('2027-02-30')).toBe(false);
    expect(isDay('2027-02-28')).toBe(true);
  });
});
