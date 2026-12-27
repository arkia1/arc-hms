import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Notice } from '@/components/ui';
import { FALLBACK_CLINIC, loadClinic } from '@/lib/server-data';

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const clinic = await loadClinic();
  return (
    <>
      <SiteHeader />
      <main id="main" className="page flex-1 py-10 sm:py-14">
        {!clinic && (
          <div className="mb-8">
            <Notice tone="warning" title="Some information is missing">
              <p>We could not reach the clinic system. Reload the page in a minute.</p>
            </Notice>
          </div>
        )}
        {children}
      </main>
      <SiteFooter clinic={clinic ?? FALLBACK_CLINIC} />
    </>
  );
}
