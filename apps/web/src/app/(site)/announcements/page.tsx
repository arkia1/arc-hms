import type { Announcement, Page } from '@cms/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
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
      <PageTitle title="News from the clinic" />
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
      <ul className="max-w-3xl">
        {news?.items.map((item) => (
          <li key={item.id} className="border-t border-line py-5">
            <h2>
              <Link className="link" href={`/announcements/${item.id}`}>
                {item.title}
              </Link>
            </h2>
            <p className="mt-1 text-muted">{formatDate(item.publishedAt!, timezone)}</p>
            <p className="mt-2 line-clamp-2">{item.body}</p>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
          {page > 1 && (
            <ButtonLink small variant="secondary" href={`/announcements?page=${page - 1}`}>
              Newer
            </ButtonLink>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <ButtonLink small variant="secondary" href={`/announcements?page=${page + 1}`}>
              Older
            </ButtonLink>
          )}
        </nav>
      )}
    </>
  );
}
