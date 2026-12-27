import {
  bookingWindow,
  checkBookingLimit,
  checkBookingWindow,
  checkCancelWindow,
} from './booking-rules.js';

const now = new Date('2027-01-10T09:00:00Z');
const rules = { minLeadHours: 2, maxAdvanceDays: 60, maxActiveBookings: 3, cancelWindowHours: 24 };
const inHours = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
const MS = 1 / 3_600_000;

describe('TC-05 booking rules', () => {
  it.each([
    ['one hour ahead', 1, 'BOOKING_TOO_SOON'],
    ['just under two hours ahead', 2 - MS, 'BOOKING_TOO_SOON'],
    ['exactly two hours ahead', 2, null],
    ['next week', 24 * 7, null],
    ['exactly 60 days ahead', 24 * 60, null],
    ['just over 60 days ahead', 24 * 60 + MS, 'BOOKING_TOO_FAR'],
    ['61 days ahead', 24 * 61, 'BOOKING_TOO_FAR'],
    ['in the past', -1, 'BOOKING_TOO_SOON'],
  ])('BR-2/BR-3: %s', (_name, hours, expected) => {
    expect(checkBookingWindow(inHours(hours), now, rules)).toBe(expected);
  });

  it('never allows a time that has already started, even with no lead time', () => {
    const noLead = { ...rules, minLeadHours: 0 };
    expect(checkBookingWindow(now, now, noLead)).toBe('BOOKING_TOO_SOON');
    expect(checkBookingWindow(inHours(MS), now, noLead)).toBeNull();
  });

  it.each([
    [0, null],
    [2, null],
    [3, 'BOOKING_LIMIT_REACHED'],
    [4, 'BOOKING_LIMIT_REACHED'],
  ])('BR-4: %i upcoming bookings', (upcoming, expected) => {
    expect(checkBookingLimit(upcoming, rules)).toBe(expected);
  });

  it.each([
    ['48 hours before', 48, null],
    ['exactly 24 hours before', 24, null],
    ['just under 24 hours before', 24 - MS, 'CANCEL_WINDOW_CLOSED'],
    ['12 hours before', 12, 'CANCEL_WINDOW_CLOSED'],
    ['after the start', -1, 'CANCEL_WINDOW_CLOSED'],
  ])('BR-5: cancel %s', (_name, hours, expected) => {
    expect(checkCancelWindow(inHours(hours), now, rules)).toBe(expected);
  });

  it('BR-5: a past appointment cannot be cancelled, even with a window of 0 hours', () => {
    expect(checkCancelWindow(inHours(-1), now, { cancelWindowHours: 0 })).toBe(
      'CANCEL_WINDOW_CLOSED',
    );
  });

  it('gives the first and last time that can be booked', () => {
    expect(bookingWindow(now, rules)).toEqual({
      earliest: new Date('2027-01-10T11:00:00Z'),
      latest: new Date('2027-03-11T09:00:00Z'),
    });
  });
});
