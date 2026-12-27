import type { Metadata } from 'next';
import { Dashboard } from '@/components/admin/dashboard';

export const metadata: Metadata = { title: 'Today' };

export default function DashboardPage() {
  return <Dashboard />;
}
