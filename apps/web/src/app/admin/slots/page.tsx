import type { Metadata } from 'next';
import { Slots } from '@/components/admin/slots';

export const metadata: Metadata = { title: 'Time slots' };

export default function SlotsPage() {
  return <Slots />;
}
