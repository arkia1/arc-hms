import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountArea } from '@/components/client-area';
import { Loading, PageTitle } from '@/components/ui';

export const metadata: Metadata = { title: 'My details' };

export default function AccountPage() {
  return (
    <>
      <PageTitle title="My details" />
      <Suspense fallback={<Loading />}>
        <AccountArea />
      </Suspense>
    </>
  );
}
