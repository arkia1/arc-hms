import type { Appointment, Inquiry, Slot } from '@cms/shared';
import { screen, within } from '@testing-library/react';
import {
  answer,
  apiError,
  button,
  client,
  clinic,
  input,
  logInAs,
  page,
  resetHarness,
  sent,
  show,
} from '@/test/harness';
import { today } from '@/lib/time';
import { Announcements } from './announcements';
import { AppointmentRow } from './appointment-row';
import { Inquiries } from './inquiries';
import { Settings } from './settings';
import { Slots } from './slots';
import { Users } from './users';

jest.mock('next/navigation', () => jest.requireActual('@/test/mocks').navigationMock);
jest.mock('@/lib/auth-client', () => jest.requireActual('@/test/mocks').authClientMock);

const admin = { ...client, id: 'admin', role: 'admin' as const };
beforeEach(() => {
  resetHarness();
  logInAs(admin);
});

const dialog = () => within(screen.getByRole('dialog'));
const future = new Date(Date.now() + 5 * 86_400_000).toISOString();
const past = new Date(Date.now() - 3_600_000).toISOString();

describe('booking actions', () => {
  const booking: Appointment = {
    id: 'a1',
    status: 'pending',
    startsAt: future,
    endsAt: future,
    service: { id: 'c1', name: 'Check-up' },
    note: null,
    statusReason: null,
    createdAt: past,
    canCancel: false,
    client: { id: 'u1', fullName: 'Deniz Kaya', email: 'd@example.com', phone: null },
  };

  it('confirms with one click', async () => {
    const changed = jest.fn();
    answer({ 'PATCH /appointments/a1/status': { body: booking } });
    const user = show(<AppointmentRow appointment={booking} onChanged={changed} />);
    await user.click(button(/^Confirm: Deniz Kaya/));
    expect(await screen.findByText(/Confirmed. The client gets an email/)).toBeInTheDocument();
    expect(changed).toHaveBeenCalled();
  });

  it('needs a reason to reject', async () => {
    answer({ 'PATCH /appointments/a1/status': { body: booking } });
    const user = show(<AppointmentRow appointment={booking} onChanged={jest.fn()} />);
    await user.click(button(/^Reject: Deniz Kaya/));
    await user.click(dialog().getByRole('button', { name: 'Reject booking' }));
    expect(dialog().getByText('Enter a reason.')).toBeInTheDocument();
    await user.type(input('Reason'), 'The doctor is away');
    await user.click(dialog().getByRole('button', { name: 'Reject booking' }));
    expect(await screen.findByText(/Rejected/)).toBeInTheDocument();
    expect(sent('PATCH /appointments/a1/status')).toEqual([
      { status: 'rejected', reason: 'The doctor is away' },
    ]);
  });

  it.each([
    ['confirmed', future, ['Cancel', 'Details']],
    ['confirmed', past, ['Completed', 'Did not attend', 'Details']],
    ['cancelled', future, ['Details']],
  ] as const)('a %s booking at %s has only the possible actions', (status, startsAt, names) => {
    show(<AppointmentRow appointment={{ ...booking, status, startsAt }} onChanged={jest.fn()} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(names);
  });

  it('explains when somebody else was faster', async () => {
    answer({ 'PATCH /appointments/a1/status': apiError(422, 'INVALID_STATUS_CHANGE') });
    const user = show(<AppointmentRow appointment={booking} onChanged={jest.fn()} />);
    await user.click(button(/^Confirm: Deniz Kaya/));
    expect(await screen.findByRole('alert')).toHaveTextContent('changed in the meantime');
  });
});

describe('time slots', () => {
  const at = (time: string) => `${today('UTC')}T${time}:00.000Z`;
  const slots: Slot[] = [
    { id: 's1', startsAt: at('09:00'), endsAt: at('09:30'), isBlocked: false, booking: null },
    {
      id: 's2',
      startsAt: at('09:30'),
      endsAt: at('10:00'),
      isBlocked: false,
      booking: { appointmentId: 'a1', clientName: 'Deniz Kaya', status: 'confirmed' },
    },
  ];
  beforeEach(() => answer({ 'GET /slots': { body: slots } }));

  it('blocks a free slot, but not a booked one', async () => {
    answer({ 'PATCH /slots/s1': { body: slots[0] } });
    const user = show(<Slots />);
    await user.click(await screen.findByRole('button', { name: /09:30\s*Deniz Kaya/ }));
    expect(dialog().queryByRole('button', { name: 'Block slot' })).toBeNull();
    await user.click(dialog().getByRole('button', { name: 'Close' }));
    await user.click(button(/09:00\s*Free/));
    await user.click(dialog().getByRole('button', { name: 'Block slot' }));
    expect(await screen.findByText('Slot blocked')).toBeInTheDocument();
    expect(sent('PATCH /slots/s1')).toEqual([{ isBlocked: true }]);
  });

  it('fills the diary and tells how many slots are new', async () => {
    answer({ 'POST /slots/generate': { status: 201, body: { created: 10, skipped: 2 } } });
    const user = show(<Slots />);
    await user.click(button('Create slots'));
    expect(await screen.findByText('10 slots created, 2 were there already')).toBeInTheDocument();
  });

  it('explains an overlapping slot', async () => {
    answer({ 'POST /slots': apiError(409, 'SLOT_OVERLAP') });
    const user = show(<Slots />);
    await user.click(button('Add slot'));
    expect(screen.getByText('Choose a time.')).toBeInTheDocument();
    await user.type(input('Start time'), '18:00');
    await user.click(button('Add slot'));
    expect(await screen.findByRole('alert')).toHaveTextContent('already a slot at this time');
    expect(sent('POST /slots')).toEqual([{ startsAt: at('18:00') }]);
  });
});

describe('news', () => {
  it('writes, checks and publishes', async () => {
    answer({
      'GET /announcements/manage': { body: page([]) },
      'POST /announcements': { body: {} },
    });
    const user = show(<Announcements />);
    expect(await screen.findByText('No news yet')).toBeInTheDocument();
    await user.click(button('Write news'));
    await user.click(dialog().getByRole('button', { name: 'Publish' }));
    expect(dialog().getByText('Enter a title.')).toBeInTheDocument();
    await user.type(input('Title'), 'Holiday');
    await user.type(input('Text'), 'Closed on Monday');
    await user.click(dialog().getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Published')).toBeInTheDocument();
    expect(sent('POST /announcements')).toEqual([
      { title: 'Holiday', body: 'Closed on Monday', status: 'published' },
    ]);
  });
});

describe('questions', () => {
  it('sends an answer', async () => {
    const question: Inquiry = {
      id: 'q1',
      reference: 'INQ-1',
      name: 'Robin',
      email: 'robin@example.com',
      message: 'Is there parking?',
      status: 'open',
      reply: null,
      repliedAt: null,
      createdAt: past,
    };
    answer({ 'GET /inquiries': { body: page([question]) }, 'PATCH /inquiries/q1': { body: {} } });
    const user = show(<Inquiries />);
    await user.click(await screen.findByRole('button', { name: 'Answer the question from Robin' }));
    await user.click(dialog().getByRole('button', { name: 'Send answer' }));
    expect(dialog().getByText('Enter a reply.')).toBeInTheDocument();
    await user.type(input('Your answer'), 'Yes');
    await user.click(dialog().getByRole('button', { name: 'Send answer' }));
    expect(await screen.findByText('Answer sent by email')).toBeInTheDocument();
    expect(sent('PATCH /inquiries/q1')).toEqual([{ reply: 'Yes' }]);
  });
});

describe('settings', () => {
  beforeEach(() =>
    answer({
      'GET /clinic': { body: clinic },
      'GET /services/manage': { body: [] },
      'PATCH /clinic': { body: clinic },
      'PUT /clinic/opening-hours': { body: clinic },
      'POST /services': apiError(409, 'SERVICE_NAME_TAKEN'),
    }),
  );

  it('saves booking rules as numbers and refuses an empty field', async () => {
    const user = show(<Settings />);
    const lead = await screen.findByLabelText(/this many hours ahead/);
    await user.clear(lead);
    await user.click(button('Save rules'));
    expect(screen.getByText('Enter a whole number.')).toBeInTheDocument();
    await user.type(lead, '4');
    await user.click(button('Save rules'));
    expect(await screen.findByText('Booking rules saved')).toBeInTheDocument();
    expect(sent('PATCH /clinic')).toEqual([
      { minLeadHours: 4, maxAdvanceDays: 60, maxActiveBookings: 3, cancelWindowHours: 24 },
    ]);
  });

  it('refuses a closing time before the opening time', async () => {
    const user = show(<Settings />);
    const closes = await screen.findByLabelText('Monday closes at');
    await user.clear(closes);
    await user.type(closes, '08:00');
    await user.click(button('Save hours'));
    expect(screen.getByRole('alert')).toHaveTextContent('must be after the opening time');
    await user.click(within(screen.getByRole('group', { name: 'Monday' })).getByRole('checkbox'));
    await user.click(button('Save hours'));
    expect(await screen.findByText('Opening hours saved')).toBeInTheDocument();
    const [body] = sent('PUT /clinic/opening-hours') as [{ days: object[] }];
    expect(body.days[1]).toEqual({ weekday: 1, isClosed: true, opensAt: null, closesAt: null });
  });

  it('saves clinic information', async () => {
    const user = show(<Settings />);
    const name = await screen.findByLabelText('Name');
    await user.clear(name);
    await user.click(button('Save information'));
    expect(screen.getByText('Enter the clinic name.')).toBeInTheDocument();
    await user.type(name, 'New name');
    await user.click(button('Save information'));
    expect(await screen.findByText('Clinic information saved')).toBeInTheDocument();
  });

  it('explains a service name that exists already', async () => {
    const user = show(<Settings />);
    await user.click(await screen.findByRole('button', { name: 'Add service' }));
    await user.type(dialog().getByLabelText('Name'), 'Check-up');
    await user.click(dialog().getByRole('button', { name: 'Save service' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('already a service');
  });
});

describe('users', () => {
  it('asks before a role changes and never offers to change your own', async () => {
    answer({
      'GET /users': { body: page([admin, client]) },
      'PATCH /users/u1/role': { body: client },
    });
    const user = show(<Users />);
    const roles = await screen.findAllByLabelText(/^Role of/);
    expect(roles).toHaveLength(1);
    await user.selectOptions(roles[0]!, 'staff');
    expect(sent('PATCH /users/u1/role')).toEqual([]);
    await user.click(dialog().getByRole('button', { name: 'Change role' }));
    expect(await screen.findByText('Role changed')).toBeInTheDocument();
    expect(sent('PATCH /users/u1/role')).toEqual([{ role: 'staff' }]);
  });
});
