'use client';

import { Button } from '@/components/ui';

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main" className="page py-16">
      <h1>This page could not be shown</h1>
      <p className="mt-3 mb-6 text-lg text-muted">Something went wrong on our side.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
