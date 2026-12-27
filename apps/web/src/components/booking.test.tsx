import type { Appointment } from '@cms/shared';
import { screen, waitFor, within } from '@testing-library/react';
import {
  answer,
  apiError,
  button,
  client,
  input,
  logInAs,
  navigation,
  page,
  resetHarness,
  sent,
  show,
} from '@/test/harness';
import { addDays, today } from '@/lib/time';
import { BookingFlow } from './booking-flow';
import { MyAppointments } from './my-appointments';
import { RequireRole } from './require-role';

jest.mock('next/navigation', () => jest.requireActual('@/test/mocks').navigationMock);
jest.mock('@/lib/auth-client', () => jest.requireActual('@/test/mocks').authClientMock);

beforeEach(resetHarness);

const day = addDays(today('UTC'), 3);
const slot = { id: 's1', startsAt: `${day}T09:00:00.000Z`, endsAt: `${day}T09:30:00.000Z` };
const services = [{ id: 'c1', name: 'Check-up', description: '', isActive: true, sortOrder: 1 }];
const appointment: Appointment = {
  id: 'a1',
  status: 'pending',
  startsAt: slot.startsAt,
  endsAt: slot.endsAt,
  service: { id: 'c1', name: 'Check-up' },
  note: null,
  statusReason: null,
  createdAt: '2027-01-01T00:00:00.000Z',
  canCancel: true,
};

describe('booking flow', () => {
  beforeEach(() => {
    answer({ 'GET /services': { body: services }, 'GET /availability': { body: [slot] } });
  });

  it('asks for a service and a time before it sends anything', async () => {
    const user = show(<BookingFlow />);
    await screen.findByRole('radio', { name: /Check-up/ });
    await user.click(button('Book this visit'));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a service and a time');
    expect(sent('POST /appointments')).toEqual([]);
  });

  it('books and says that the visit waits for confirmation', async () => {
    answer({ 'POST /appointments': { status: 201, body: appointment } });
    const user = show(<BookingFlow />);
    await user.click(await screen.findByRole('radio', { name: /Check-up/ }));
    await user.click(await screen.findByRole('button', { name: /^09:00/ }));
    await user.type(input(/Note for the clinic/), 'Ground floor');
    await user.click(button('Book this visit'));
    expect(await screen.findByRole('heading', { name: 'We received your booking' })).toHaveFocus();
    expect(screen.getByText(/waiting for confirmation/)).toBeInTheDocument();
    expect(sent('POST /appointments')).toEqual([
      { slotId: 's1', serviceId: 'c1', note: 'Ground floor' },
    ]);
  });

  it('loads the times again when the time was just booked', async () => {
    answer({
      'POST /appointments': () => {
        answer({ 'GET /availability': { body: [] } });
        return apiError(409, 'SLOT_UNAVAILABLE');
      },
    });
    const user = show(<BookingFlow />);
    await user.click(await screen.findByRole('radio', { name: /Check-up/ }));
    await user.click(await screen.findByRole('button', { name: /^09:00/ }));
    await user.type(input(/Note for the clinic/), 'Keep me');
    await user.click(button('Book this visit'));
    expect(await screen.findByRole('alert')).toHaveTextContent('was just booked');
    await waitFor(() => expect(screen.queryByRole('button', { name: /^09:00/ })).toBeNull());
    expect(input(/Note for the clinic/)).toHaveValue('Keep me');
  });

  it('shows the rule when a booking is not allowed', async () => {
    answer({ 'POST /appointments': apiError(422, 'BOOKING_LIMIT_REACHED') });
    const user = show(<BookingFlow />);
    await user.click(await screen.findByRole('radio', { name: /Check-up/ }));
    await user.click(await screen.findByRole('button', { name: /^09:00/ }));
    await user.click(button('Book this visit'));
    expect(await screen.findByRole('alert')).toHaveTextContent('already have 3 upcoming bookings');
  });

  it('says so when the time from the home page is gone', async () => {
    navigation.search = `day=${day}&slot=gone`;
    show(<BookingFlow />);
    expect(await screen.findByText(/The time you chose was just booked/)).toBeInTheDocument();
  });
});

describe('my appointments', () => {
  it('shows loading, then an empty page with the next step', async () => {
    answer({ 'GET /appointments': { body: page([]) } });
    show(<MyAppointments />);
    expect(screen.getByText(/Loading your appointments/)).toBeInTheDocument();
    expect(await screen.findByText('You have no appointments yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book a visit' })).toHaveAttribute('href', '/book');
  });

  it('shows an error and loads again', async () => {
    answer({ 'GET /appointments': 'offline' });
    const user = show(<MyAppointments />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection');
    answer({ 'GET /appointments': { body: page([appointment]) } });
    await user.click(button('Try again'));
    expect(await screen.findByText('Waiting for confirmation')).toBeInTheDocument();
  });

  it('asks before cancelling', async () => {
    answer({
      'GET /appointments': { body: page([appointment]) },
      'PATCH /appointments/a1/status': { body: appointment },
    });
    const user = show(<MyAppointments />);
    await user.click(await screen.findByRole('button', { name: /Cancel the visit/ }));
    expect(sent('PATCH /appointments/a1/status')).toEqual([]);
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel visit' }),
    );
    expect(await screen.findByText('Appointment cancelled')).toBeInTheDocument();
    expect(sent('PATCH /appointments/a1/status')).toEqual([{ status: 'cancelled' }]);
  });

  it('tells people to call when it is too late to cancel', async () => {
    answer({ 'GET /appointments': { body: page([{ ...appointment, canCancel: false }]) } });
    show(<MyAppointments />);
    expect(await screen.findByText(/Too late to cancel online. Call us on \+90 111/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Cancel/ })).toBeNull();
  });
});

describe('protected pages', () => {
  const secret = <RequireRole roles={['admin']}>{() => <p>Secret</p>}</RequireRole>;

  it('sends visitors to the login and remembers the page', async () => {
    navigation.path = '/book';
    navigation.search = 'service=1';
    show(secret);
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith('/login?next=%2Fbook%3Fservice%3D1'),
    );
    expect(screen.queryByText('Secret')).toBeNull();
  });

  it('does not show staff pages to clients', async () => {
    logInAs(client);
    show(secret);
    expect(await screen.findByText('This page is not part of your account')).toBeInTheDocument();
    expect(screen.queryByText('Secret')).toBeNull();
  });
});
