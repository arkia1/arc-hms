import type { ClinicService } from '@cms/shared';
import type { Metadata } from 'next';
import { OpeningHoursTable } from '@/components/opening-hours';
import { ButtonLink, Empty, Notice, PageTitle } from '@/components/ui';
import { load, loadClinic } from '@/lib/server-data';

export const metadata: Metadata = { title: 'Services' };

export default async function ServicesPage() {
  const [services, clinic] = await Promise.all([load<ClinicService[]>('/services'), loadClinic()]);
  return (
    <>
      <PageTitle title="Services and opening hours">
        <p>Not sure which one you need? Book a general check-up, or ask us first.</p>
      </PageTitle>
      <div className="grid gap-12 lg:grid-cols-[7fr_5fr] lg:gap-14">
        <section aria-label="Services">
          {!services && (
            <Notice tone="danger">
              <p>We could not load the services. Reload the page in a minute.</p>
            </Notice>
          )}
          {services?.length === 0 && <Empty title="No services are listed yet" />}
          <ul>
            {services?.map((service) => (
              <li
                key={service.id}
                className="flex flex-col gap-3 border-t border-line py-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8"
              >
                <div>
                  <h2>{service.name}</h2>
                  {service.description && <p className="mt-1 text-muted">{service.description}</p>}
                </div>
                <ButtonLink
                  small
                  variant="secondary"
                  className="shrink-0 self-start"
                  href={`/book?service=${service.id}`}
                  aria-label={`Book ${service.name}`}
                >
                  Book
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
        {clinic && clinic.openingHours.length > 0 && (
          <section>
            <h2 className="mb-3">Opening hours</h2>
            <OpeningHoursTable />
          </section>
        )}
      </div>
    </>
  );
}
