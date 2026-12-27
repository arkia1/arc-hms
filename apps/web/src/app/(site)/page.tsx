import type { Announcement, ClinicService, Page } from '@cms/shared';
import Link from 'next/link';
import { HomeDiary } from '@/components/home-diary';
import { OpeningHoursTable } from '@/components/opening-hours';
import { FALLBACK_CLINIC, load, loadClinic } from '@/lib/server-data';
import { formatDate } from '@/lib/time';

export default async function HomePage() {
  const [clinicOrNull, services, news] = await Promise.all([
    loadClinic(),
    load<ClinicService[]>('/services'),
    load<Page<Announcement>>('/announcements?pageSize=3'),
  ]);
  const clinic = clinicOrNull ?? FALLBACK_CLINIC;

  return (
    <div className="grid gap-16">
      <section className="grid items-start gap-8 lg:grid-cols-[5fr_7fr] lg:gap-14">
        <div className="lg:pt-6">
          <h1 className="text-[clamp(2.3rem,1.5rem+3.4vw,3.9rem)]">Choose a time that suits you</h1>
          <p className="mt-5 max-w-md text-lg">
            These are the free times in our diary right now. Pick one and tell us what the visit is
            for. We confirm by email.
          </p>
          {clinic.phone && (
            <p className="mt-4 text-muted">
              Prefer to talk?{' '}
              <a className="link" href={`tel:${clinic.phone.replace(/[^+\d]/g, '')}`}>
                Call {clinic.phone}
              </a>
            </p>
          )}
        </div>
        <HomeDiary />
      </section>

      <section className="grid gap-10 lg:grid-cols-[7fr_5fr] lg:gap-14">
        <div>
          <h2>{clinic.tagline || 'What we do'}</h2>
          {clinic.description && <p className="mt-3 max-w-prose">{clinic.description}</p>}
          {services && services.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
              {services.map((service) => (
                <li key={service.id}>
                  <Link className="link text-lg" href={`/book?service=${service.id}`}>
                    {service.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        {clinic.openingHours.length > 0 && (
          <div>
            <h2 className="mb-3">Opening hours</h2>
            <OpeningHoursTable />
          </div>
        )}
      </section>

      {news && news.items.length > 0 && (
        <section>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
            <h2>News from the clinic</h2>
            <Link className="link" href="/announcements">
              All news
            </Link>
          </div>
          <ul>
            {news.items.map((item) => (
              <li
                key={item.id}
                className="border-t border-line py-4 sm:grid sm:grid-cols-[11rem_1fr]"
              >
                <p className="text-muted">{formatDate(item.publishedAt!, clinic.timezone)}</p>
                <h3>
                  <Link className="link" href={`/announcements/${item.id}`}>
                    {item.title}
                  </Link>
                </h3>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
