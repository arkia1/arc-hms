import type { Announcement, Page } from '@cms/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { OpeningHoursTable } from '@/components/opening-hours';
import { ButtonLink, Empty, Notice, PageTitle } from '@/components/ui';
import { FALLBACK_CLINIC, load, loadClinic } from '@/lib/server-data';
import { formatDate } from '@/lib/time';

export const metadata: Metadata = { title: 'News' };

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const [news, clinic] = await Promise.all([
    load<Page<Announcement>>(`/announcements?page=${page}&pageSize=10`),
    loadClinic(),
  ]);
  const timezone = (clinic ?? FALLBACK_CLINIC).timezone;
  const pages = news ? Math.ceil(news.total / news.pageSize) : 0;

  return (
    <>
      <PageTitle band title="News from the clinic" />
      <div className="grid items-start gap-8 lg:grid-cols-[2fr_1fr]">
        <div>
          {!news && (
            <Notice tone="danger">
              <p>We could not load the news. Reload the page in a minute.</p>
            </Notice>
          )}
          {news?.items.length === 0 && (
            <Empty title="There is no news right now">
              <p>Holidays and changes to our hours appear here.</p>
            </Empty>
          )}
          <ul className="grid gap-5 sm:gap-6">
            {news?.items.map((item, i) => {
              const newest = page === 1 && i === 0;
              return (
                <li key={item.id} className={newest ? 'frame' : 'card'}>
                  <p className="label caps text-secondary">
                    {formatDate(item.publishedAt!, timezone)}
                  </p>
                  <h2 className={`mt-3 break-words ${newest ? 'text-[1.9rem]' : ''}`}>
                    <Link
                      className="underline-offset-4 hover:underline"
                      href={`/announcements/${item.id}`}
                    >
                      {item.title}
                    </Link>
                  </h2>
                  <p className={`mt-2 line-clamp-3 break-words ${newest ? 'text-lg' : ''}`}>
                    {item.body}
                  </p>
                </li>
              );
            })}
          </ul>
          {pages > 1 && (
            <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
              {page > 1 && (
                <ButtonLink small variant="secondary" href={`/announcements?page=${page - 1}`}>
                  Newer
                </ButtonLink>
              )}
              <span className="label">
                Page {page} of {pages}
              </span>
              {page < pages && (
                <ButtonLink small variant="secondary" href={`/announcements?page=${page + 1}`}>
                  Older
                </ButtonLink>
              )}
            </nav>
          )}
        </div>
        {clinic && clinic.openingHours.length > 0 && (
          <section className="card">
            <h2 className="mb-4">Opening hours</h2>
            <OpeningHoursTable />
            <ButtonLink small variant="secondary" className="mt-5 w-full" href="/contact">
              Ask a question
            </ButtonLink>
          </section>
        )}
      </div>
    </>
  );
}
