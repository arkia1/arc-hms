import { APPOINTMENT_STATUSES, type AppointmentStatus } from '@cms/shared';
import { checkStatusChange } from './status-rules.js';

const now = new Date('2027-01-10T09:00:00Z');
const inHours = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
const base = { now, rules: { cancelWindowHours: 24 }, reason: 'A reason' };

const pairs = APPOINTMENT_STATUSES.flatMap((from) =>
  APPOINTMENT_STATUSES.map((to): [AppointmentStatus, AppointmentStatus] => [from, to]),
);

describe('TC-07 status changes by staff (BR-6)', () => {
  const allowed = [
    'pending>confirmed',
    'pending>rejected',
    'pending>cancelled',
    'confirmed>cancelled',
    'confirmed>completed',
    'confirmed>no_show',
  ];

  it.each(pairs)('%s to %s', (from, to) => {
    const result = checkStatusChange({ ...base, actor: 'staff', from, to, startsAt: inHours(-1) });
    expect(result).toBe(allowed.includes(`${from}>${to}`) ? null : 'INVALID_STATUS_CHANGE');
  });

  it.each(['rejected', 'cancelled'] as const)('%s needs a reason', (to) => {
    const change = { ...base, actor: 'staff', from: 'pending', to, startsAt: inHours(5) } as const;
    expect(checkStatusChange({ ...change, reason: undefined })).toBe('REASON_REQUIRED');
    expect(checkStatusChange({ ...change, reason: '' })).toBe('REASON_REQUIRED');
    expect(checkStatusChange(change)).toBeNull();
  });

  it.each(['completed', 'no_show'] as const)('%s is only possible after the start', (to) => {
    const change = { ...base, actor: 'staff', from: 'confirmed', to } as const;
    expect(checkStatusChange({ ...change, startsAt: inHours(1) })).toBe('INVALID_STATUS_CHANGE');
    expect(checkStatusChange({ ...change, startsAt: now })).toBeNull();
  });

  it('staff can cancel inside the 24 hour window', () => {
    expect(
      checkStatusChange({
        ...base,
        actor: 'staff',
        from: 'confirmed',
        to: 'cancelled',
        startsAt: inHours(1),
      }),
    ).toBeNull();
  });
});

describe('status changes by clients', () => {
  const client = { ...base, reason: undefined, actor: 'client' as const, startsAt: inHours(48) };

  it.each(pairs)('%s to %s', (from, to) => {
    const active = from === 'pending' || from === 'confirmed';
    const expected = to !== 'cancelled' ? 'FORBIDDEN' : active ? null : 'INVALID_STATUS_CHANGE';
    expect(checkStatusChange({ ...client, from, to })).toBe(expected);
  });

  it('cannot cancel less than 24 hours before', () => {
    expect(
      checkStatusChange({ ...client, from: 'confirmed', to: 'cancelled', startsAt: inHours(12) }),
    ).toBe('CANCEL_WINDOW_CLOSED');
  });
});
