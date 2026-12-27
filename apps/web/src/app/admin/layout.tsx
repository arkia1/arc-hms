import type { Metadata } from 'next';
import { type ReactNode, Suspense } from 'react';
import { AdminShell } from '@/components/admin/admin-shell';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Staff area', robots: { index: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
