import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AppointmentsArea } from '@/components/client-area';
import { Loading, PageTitle } from '@/components/ui';

export const metadata: Metadata = { title: 'My appointments' };

export default function AppointmentsPage() {
  return (
    <>
      <PageTitle title="My appointments" />
      <Suspense fallback={<Loading />}>
        <AppointmentsArea />
      </Suspense>
    </>
  );
}
