import type { Announcement } from '@cms/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';
import { api, ApiError } from '@/lib/api';
import { FALLBACK_CLINIC, loadClinic } from '@/lib/server-data';
import { formatDate } from '@/lib/time';

type Props = { params: Promise<{ id: string }> };

const loadItem = cache(async (id: string) => {
  await connection();
  try {
    return await api<Announcement>(`/announcements/${encodeURIComponent(id)}`);
  } catch (error) {
    // A malformed id in the address is also just a page that does not exist.
    if (error instanceof ApiError && ['NOT_FOUND', 'VALIDATION_FAILED'].includes(error.code)) {
      return null;
    }
    throw error;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await loadItem((await params).id);
  return { title: item?.title ?? 'Not found' };
}

export default async function AnnouncementPage({ params }: Props) {
  const [item, clinic] = await Promise.all([loadItem((await params).id), loadClinic()]);
  if (!item) notFound();
  return (
    <article className="frame mx-auto max-w-3xl">
      <h1 className="break-words">{item.title}</h1>
      <p className="label caps mt-3 border-b border-line pb-5 text-secondary">
        {formatDate(item.publishedAt!, (clinic ?? FALLBACK_CLINIC).timezone)}
      </p>
      <p className="mt-6 text-lg break-words whitespace-pre-line">{item.body}</p>
      <p className="mt-10">
        <Link className="link" href="/announcements">
          All news
        </Link>
      </p>
    </article>
  );
}
