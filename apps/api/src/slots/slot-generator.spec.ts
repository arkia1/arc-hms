import type { OpeningHours } from '@cms/shared';
import { generateSlots } from './slot-generator.js';

const closed = { isClosed: true, opensAt: null, closesAt: null };
const week = (open: Record<number, [string, string]>): OpeningHours[] =>
  Array.from({ length: 7 }, (_, weekday) =>
    open[weekday]
      ? { weekday, isClosed: false, opensAt: open[weekday][0], closesAt: open[weekday][1] }
      : { weekday, ...closed },
  );
const past = new Date('2026-01-01T00:00:00Z');
const starts = (slots: { startsAt: Date }[]) => slots.map((s) => s.startsAt.toISOString());

describe('slot generation', () => {
  it('fills the opening hours with 30-minute slots in local time', () => {
    // Monday 4 January 2027; Cyprus is UTC+2 in winter.
    const slots = generateSlots(
      '2027-01-04',
      '2027-01-04',
      week({ 1: ['09:00', '10:30'] }),
      'Asia/Famagusta',
      past,
    );
    expect(starts(slots)).toEqual([
      '2027-01-04T07:00:00.000Z',
      '2027-01-04T07:30:00.000Z',
      '2027-01-04T08:00:00.000Z',
    ]);
    expect(slots[0]!.endsAt.toISOString()).toBe('2027-01-04T07:30:00.000Z');
  });

  it('skips closed days and includes both ends of the range', () => {
    const slots = generateSlots(
      '2027-01-03',
      '2027-01-10',
      week({ 0: ['10:00', '10:30'] }),
      'UTC',
      past,
    );
    expect(starts(slots)).toEqual(['2027-01-03T10:00:00.000Z', '2027-01-10T10:00:00.000Z']);
  });

  it('leaves out a last slot that would end after closing time', () => {
    const slots = generateSlots(
      '2027-01-04',
      '2027-01-04',
      week({ 1: ['09:00', '09:45'] }),
      'UTC',
      past,
    );
    expect(slots).toHaveLength(1);
  });

  it('leaves out times that have passed', () => {
    const now = new Date('2027-01-04T09:00:00Z');
    const slots = generateSlots(
      '2027-01-04',
      '2027-01-04',
      week({ 1: ['08:30', '10:00'] }),
      'UTC',
      now,
    );
    expect(starts(slots)).toEqual(['2027-01-04T09:30:00.000Z']);
  });

  it('keeps local opening times when the clocks change', () => {
    // The clocks go forward on Sunday 28 March 2027.
    const slots = generateSlots(
      '2027-03-26',
      '2027-03-29',
      week({ 1: ['09:00', '09:30'], 5: ['09:00', '09:30'] }),
      'Asia/Famagusta',
      past,
    );
    expect(starts(slots)).toEqual(['2027-03-26T07:00:00.000Z', '2027-03-29T06:00:00.000Z']);
  });
});
