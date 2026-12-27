'use client';

import type { Inquiry, Page } from '@cms/shared';
import { formatDate } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useAuth } from './auth-context';
import { useClinic } from './clinic-context';
import { ErrorNotice } from './feedback';

/** Earlier questions of a logged-in client, with the answers. */
export function MyQuestions() {
  const auth = useAuth();
  const { timezone } = useClinic();
  const isClient = auth.status === 'in' && auth.profile.role === 'client';
  const questions = useApi<Page<Inquiry>>(isClient ? '/inquiries?pageSize=20' : null);

  if (!isClient) return null;
  if (questions.error) return <ErrorNotice error={questions.error} onRetry={questions.reload} />;
  if (!questions.data?.items.length) return null;
  return (
    <section className="card">
      <h2 className="mb-4">Your questions</h2>
      <ul>
        {questions.data.items.map((q) => (
          <li key={q.id} className="border-t border-line py-4">
            <p className="label text-secondary">
              {formatDate(q.createdAt, timezone)}, reference {q.reference}
            </p>
            <p className="mt-1 break-words whitespace-pre-line">{q.message}</p>
            {q.reply ? (
              <div className="mt-3 rounded-control border border-line bg-linen px-4 py-3">
                <p className="label caps mb-1 text-secondary">Our answer</p>
                <p className="break-words whitespace-pre-line">{q.reply}</p>
              </div>
            ) : (
              <p className="mt-2 font-semibold">We have not answered this yet.</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
