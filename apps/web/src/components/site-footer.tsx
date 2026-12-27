import type { Clinic } from '@cms/shared';
import Link from 'next/link';

export function SiteFooter({ clinic }: { clinic: Clinic }) {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="page grid gap-x-8 gap-y-6 py-8 sm:grid-cols-[1fr_auto]">
        <address className="label grid gap-1.5 text-secondary not-italic">
          <p className="font-sans text-lg font-semibold tracking-normal text-primary">
            {clinic.name}
          </p>
          {clinic.address && <p>{clinic.address}</p>}
          {clinic.phone && (
            <p>
              <a
                className="underline underline-offset-4"
                href={`tel:${clinic.phone.replace(/[^+\d]/g, '')}`}
              >
                {clinic.phone}
              </a>
            </p>
          )}
          {clinic.email && (
            <p>
              <a className="underline underline-offset-4" href={`mailto:${clinic.email}`}>
                {clinic.email}
              </a>
            </p>
          )}
        </address>
        <nav aria-label="Footer" className="flex flex-col gap-3 sm:items-end">
          <Link className="label caps text-primary underline underline-offset-4" href="/book">
            Book a visit
          </Link>
          <Link className="label caps text-primary underline underline-offset-4" href="/contact">
            Ask a question
          </Link>
        </nav>
        <p className="border-t border-line pt-4 text-muted sm:col-span-2">
          In an emergency, call your local emergency number. Do not use this website.
        </p>
      </div>
    </footer>
  );
}
