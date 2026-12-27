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
      <PageTitle band title="Ask us a question">
        <p>
          We answer by email. Please do not send medical details here: talk about those during your
          visit.
        </p>
      </PageTitle>
      <div className="grid items-start gap-8 lg:grid-cols-[7fr_5fr]">
        <div className="grid min-w-0 gap-8">
          <div className="frame">
            <ContactForm />
          </div>
          <MyQuestions />
        </div>
        <section className="grid gap-6">
          <div className="card">
            <h2 className="mb-4">Visit or call</h2>
            <dl className="divide-y divide-line border-t border-line">
              {clinic.address && (
                <div className="grid gap-1 py-3">
                  <dt className="label caps text-secondary">Address</dt>
                  <dd>{clinic.address}</dd>
                </div>
              )}
              {clinic.phone && (
                <div className="grid gap-1 py-3">
                  <dt className="label caps text-secondary">Phone</dt>
                  <dd>
                    <a className="link" href={`tel:${clinic.phone.replace(/[^+\d]/g, '')}`}>
                      {clinic.phone}
                    </a>
                  </dd>
                </div>
              )}
              {clinic.email && (
                <div className="grid gap-1 pt-3">
                  <dt className="label caps text-secondary">Email</dt>
                  <dd>
                    <a className="link break-all" href={`mailto:${clinic.email}`}>
                      {clinic.email}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
          {clinic.openingHours.length > 0 && (
            <div className="card">
              <h2 className="mb-4">Opening hours</h2>
              <OpeningHoursTable />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
