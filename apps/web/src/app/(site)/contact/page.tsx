import type { Metadata } from 'next';
import { ContactForm } from '@/components/contact-form';
import { MyQuestions } from '@/components/my-questions';
import { OpeningHoursTable } from '@/components/opening-hours';
import { PageTitle } from '@/components/ui';
import { FALLBACK_CLINIC, loadClinic } from '@/lib/server-data';

export const metadata: Metadata = { title: 'Contact' };

export default async function ContactPage() {
  const clinic = (await loadClinic()) ?? FALLBACK_CLINIC;
  return (
    <>
      <PageTitle title="Ask us a question">
        <p>
          We answer by email. Please do not send medical details here: talk about those during your
          visit.
        </p>
      </PageTitle>
      <div className="grid gap-12 lg:grid-cols-[7fr_5fr] lg:gap-14">
        <div className="grid content-start gap-12">
          <ContactForm />
          <MyQuestions />
        </div>
        <section className="grid content-start gap-8">
          <div>
            <h2 className="mb-2">Visit or call</h2>
            {clinic.address && <p>{clinic.address}</p>}
            {clinic.phone && (
              <p>
                <a className="link" href={`tel:${clinic.phone.replace(/[^+\d]/g, '')}`}>
                  {clinic.phone}
                </a>
              </p>
            )}
            {clinic.email && (
              <p>
                <a className="link" href={`mailto:${clinic.email}`}>
                  {clinic.email}
                </a>
              </p>
            )}
          </div>
          {clinic.openingHours.length > 0 && (
            <div>
              <h2 className="mb-2">Opening hours</h2>
              <OpeningHoursTable />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
