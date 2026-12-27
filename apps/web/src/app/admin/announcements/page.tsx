import type { Metadata } from 'next';
import { Announcements } from '@/components/admin/announcements';

export const metadata: Metadata = { title: 'News' };

export default function AnnouncementsPage() {
  return <Announcements />;
}
