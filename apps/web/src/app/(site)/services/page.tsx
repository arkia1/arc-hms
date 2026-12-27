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
      <PageTitle band title="Services and opening hours">
        <p>Not sure which one you need? Book a general check-up, or ask us first.</p>
      </PageTitle>
      <div className="grid items-start gap-8 lg:grid-cols-[2fr_1fr]">
        <section aria-label="Services">
          {!services && (
            <Notice tone="danger">
              <p>We could not load the services. Reload the page in a minute.</p>
            </Notice>
          )}
          {services?.length === 0 && <Empty title="No services are listed yet" />}
          <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6">
            {services?.map((service) => (
              <li key={service.id} className="card flex flex-col">
                <h2>{service.name}</h2>
                {service.description && <p className="mt-2 text-pretty">{service.description}</p>}
                <div className="mt-auto pt-5">
                  <div className="border-t border-line pt-4">
                    <ButtonLink
                      small
                      variant="secondary"
                      href={`/book?service=${service.id}`}
                      aria-label={`Book ${service.name}`}
                    >
                      Book
                    </ButtonLink>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
        {clinic && clinic.openingHours.length > 0 && (
          <section className="card">
            <h2 className="mb-4">Opening hours</h2>
            <OpeningHoursTable />
          </section>
        )}
      </div>
    </>
  );
}
