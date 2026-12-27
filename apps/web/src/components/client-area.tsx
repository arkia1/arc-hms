'use client';

import { AccountForm } from './account-form';
import { BookingFlow } from './booking-flow';
import { MyAppointments } from './my-appointments';
import { RequireRole } from './require-role';

/** The pages behind a login, each with the roles that may open it. */

export const BookArea = () => <RequireRole roles={['client']}>{() => <BookingFlow />}</RequireRole>;

export const AppointmentsArea = () => (
  <RequireRole roles={['client']}>{() => <MyAppointments />}</RequireRole>
);

export const AccountArea = () => (
  <RequireRole roles={['client', 'staff', 'admin']}>
    {(profile) => <AccountForm key={profile.id} profile={profile} />}
  </RequireRole>
);
