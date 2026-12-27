import type { Metadata } from 'next';
import { Appointments } from '@/components/admin/appointments';

export const metadata: Metadata = { title: 'Appointments' };

export default function AppointmentsPage() {
  return <Appointments />;
}
