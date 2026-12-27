import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BookArea } from '@/components/client-area';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Book a visit' };

export default function BookPage() {
  // The heading belongs to the form, because it changes once the visit is booked.
  return (
    <Suspense fallback={<Loading />}>
      <BookArea />
    </Suspense>
  );
}
