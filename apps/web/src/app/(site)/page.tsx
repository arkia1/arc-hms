import type { Announcement, ClinicService, Page } from '@cms/shared';
import Image from 'next/image';
import Link from 'next/link';
import { HomeDiary } from '@/components/home-diary';
import { OpeningHoursTable, OpenToday } from '@/components/opening-hours';
import { ButtonLink } from '@/components/ui';
import clinicRoom from '@/images/clinic-room.jpg';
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
    <>
      <section className="band band-first grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-14">
        <figure>
          <Image
            src={clinicRoom}
            alt="A doctor in a bright room of the clinic, with plants at the window"
            preload
            placeholder="blur"
            sizes="(min-width: 64rem) 30rem, 100vw"
            className="aspect-[4/3] w-full rounded-xl border border-line object-cover"
          />
          {clinic.address && (
            <figcaption className="label caps mt-2 text-secondary">{clinic.address}</figcaption>
          )}
        </figure>
        <div>
          <OpenToday />
          <h1 className="display mt-4">Choose a time that suits you</h1>
          {clinic.tagline && <p className="note mt-3">{clinic.tagline}</p>}
          <p className="mt-4 max-w-xl text-lg text-pretty">
            These are the free times in our diary right now. Pick one and tell us what the visit is
            for. We confirm by email.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <ButtonLink href="#diary" className="max-sm:w-full">
              Choose a free time
            </ButtonLink>
            {clinic.phone && (
              <a
                className="label caps inline-flex min-h-11 items-center justify-center rounded-control border border-primary bg-card px-6 text-[0.8rem] font-semibold text-primary transition-colors hover:bg-tint max-sm:w-full"
                href={`tel:${clinic.phone.replace(/[^+\d]/g, '')}`}
              >
                Call {clinic.phone}
              </a>
            )}
          </div>
        </div>
      </section>

      <section id="diary" className="band pt-10 pb-12 sm:pt-14 sm:pb-16">
        <h2 className="mb-5 text-[1.75rem]">Free times in our diary</h2>
        <HomeDiary />
      </section>

      <section className="grid items-start gap-10 py-12 sm:py-16 lg:grid-cols-[7fr_5fr] lg:gap-14">
        <div>
          <h2 className="text-[1.75rem]">What we do</h2>
          {clinic.description && (
            <p className="mt-3 max-w-prose text-lg text-pretty">{clinic.description}</p>
          )}
          {services && services.length > 0 && (
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {services.map((service) => (
                <li key={service.id} className="py-4">
                  <Link
                    className="text-lg font-semibold text-primary underline-offset-4 hover:underline"
                    href={`/book?service=${service.id}`}
                  >
                    {service.name}
                  </Link>
                  {service.description && (
                    <p className="mt-0.5 text-muted">{service.description}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        {clinic.openingHours.length > 0 && (
          <div className="card">
            <h2 className="mb-4">Opening hours</h2>
            <OpeningHoursTable />
          </div>
        )}
      </section>

      {news && news.items.length > 0 && (
        <section className="band band-last pt-12 sm:pt-16">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-[1.75rem]">News from the clinic</h2>
            <Link className="link" href="/announcements">
              All news
            </Link>
          </div>
          <ul className="grid gap-4 md:grid-cols-3 md:gap-6">
            {news.items.map((item) => (
              <li key={item.id} className="card">
                <p className="label caps text-secondary">
                  {formatDate(item.publishedAt!, clinic.timezone)}
                </p>
                <h3 className="mt-3 text-[1.3rem] leading-snug font-medium break-words">
                  <Link
                    className="underline-offset-4 hover:underline"
                    href={`/announcements/${item.id}`}
                  >
                    {item.title}
                  </Link>
                </h3>
                <p className="mt-2 line-clamp-3 break-words text-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
