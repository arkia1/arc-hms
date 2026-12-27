import type { Clinic } from '@cms/shared';
import Link from 'next/link';

export function SiteFooter({ clinic }: { clinic: Clinic }) {
  return (
    <footer className="mt-auto bg-ink text-white">
      <div className="page grid gap-6 py-10 sm:grid-cols-[2fr_1fr]">
        <address className="not-italic">
          <p className="text-lg font-bold">{clinic.name}</p>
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
        <nav aria-label="Footer" className="flex flex-col gap-1">
          <Link className="underline underline-offset-4" href="/book">
            Book a visit
          </Link>
          <Link className="underline underline-offset-4" href="/contact">
            Ask a question
          </Link>
          <Link className="underline underline-offset-4" href="/login">
            Log in
          </Link>
        </nav>
        <p className="text-sm sm:col-span-2">
          In an emergency, call your local emergency number. Do not use this website.
        </p>
      </div>
    </footer>
  );
}
