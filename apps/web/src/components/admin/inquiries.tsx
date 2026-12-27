'use client';

import { type Inquiry, type InquiryStatus, type Page, replySchema } from '@cms/shared';
import { useState } from 'react';
import { api, toQuery } from '@/lib/api';
import { formatDayTime } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useForm } from '@/lib/use-form';
import { useClinic } from '../clinic-context';
import { Dialog } from '../dialog';
import { ErrorNotice, useToast } from '../feedback';
import { TextArea } from '../fields';
import { Pagination } from '../pagination';
import { Badge, Button, Empty, Loading, PageTitle } from '../ui';

const FILTERS: { value: InquiryStatus | ''; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'answered', label: 'Answered' },
  { value: '', label: 'All' },
];

export function Inquiries() {
  const { timezone } = useClinic();
  const toast = useToast();
  const [status, setStatus] = useState<InquiryStatus | ''>('open');
  const [page, setPage] = useState(1);
  const list = useApi<Page<Inquiry>>(`/inquiries${toQuery({ status, page, pageSize: 10 })}`);
  const [answering, setAnswering] = useState<Inquiry | null>(null);

  return (
    <>
      <PageTitle title="Questions" />
      <div role="group" aria-label="Show" className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.label}
            type="button"
            aria-pressed={status === f.value}
            className={`label min-h-10 rounded-full border px-4 transition-colors ${
              status === f.value
                ? 'border-primary bg-primary text-white'
                : 'border-line bg-card hover:border-primary'
            }`}
            onClick={() => {
              setStatus(f.value);
              setPage(1);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      {list.error ? (
        <ErrorNotice error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading label="Loading questions" />
      ) : list.data.total === 0 ? (
        <div className="frame">
          <Empty title={status === 'open' ? 'All questions are answered' : 'No questions here'} />
        </div>
      ) : (
        <>
          <ul className="frame divide-y divide-line">
            {list.data.items.map((q) => (
              <li key={q.id} className="py-6 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="text-xl font-semibold break-words">{q.name}</h2>
                  <Badge
                    className={
                      q.reply
                        ? 'bg-primary-soft text-on-primary-soft'
                        : 'bg-warning-soft text-on-warning-soft'
                    }
                  >
                    {q.reply ? 'Answered' : 'Open'}
                  </Badge>
                </div>
                <p className="label mt-1 text-secondary">
                  {formatDayTime(q.createdAt, timezone)}, reference {q.reference},{' '}
                  <a className="link wrap-anywhere" href={`mailto:${q.email}`}>
                    {q.email}
                  </a>
                </p>
                <p className="mt-3 max-w-prose break-words whitespace-pre-line">{q.message}</p>
                {q.reply ? (
                  <div className="mt-4 rounded-control border border-line bg-linen px-4 py-3">
                    <p className="label caps mb-1 text-secondary">Our answer</p>
                    <p className="break-words whitespace-pre-line">{q.reply}</p>
                  </div>
                ) : (
                  <Button
                    small
                    className="mt-4"
                    aria-label={`Answer the question from ${q.name}`}
                    onClick={() => setAnswering(q)}
                  >
                    Answer
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={list.data} onChange={setPage} />
        </>
      )}
      {answering && (
        <ReplyDialog
          inquiry={answering}
          onClose={() => setAnswering(null)}
          onSent={() => {
            setAnswering(null);
            toast('Answer sent by email');
            list.reload();
          }}
        />
      )}
    </>
  );
}

function ReplyDialog({
  inquiry,
  onClose,
  onSent,
}: {
  inquiry: Inquiry;
  onClose: () => void;
  onSent: () => void;
}) {
  const { form, field, submitting, failure } = useForm({
    schema: replySchema,
    initial: { reply: '' },
    onSubmit: async (values) => {
      await api(`/inquiries/${inquiry.id}`, { method: 'PATCH', body: values });
      onSent();
    },
  });
  return (
    <Dialog title={`Answer ${inquiry.name}`} onClose={onClose}>
      <p className="mb-4 max-h-40 overflow-y-auto rounded-control border border-line bg-linen px-4 py-3 break-words whitespace-pre-line">
        {inquiry.message}
      </p>
      <form {...form} className="grid gap-5">
        {failure !== null && <ErrorNotice error={failure} />}
        <TextArea
          label="Your answer"
          rows={6}
          hint="We send this by email. It cannot be changed afterwards."
          {...field('reply')}
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={submitting && 'Sending…'}>
            Send answer
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Go back
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
