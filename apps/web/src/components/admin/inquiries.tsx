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
import { Button, Empty, Loading } from '../ui';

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
      <h1 className="mb-6">Questions</h1>
      <div role="group" aria-label="Show" className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f.label}
            small
            variant={status === f.value ? 'primary' : 'secondary'}
            aria-pressed={status === f.value}
            onClick={() => {
              setStatus(f.value);
              setPage(1);
            }}
          >
            {f.label}
          </Button>
        ))}
      </div>
      {list.error ? (
        <ErrorNotice error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading label="Loading questions" />
      ) : list.data.total === 0 ? (
        <Empty title={status === 'open' ? 'All questions are answered' : 'No questions here'} />
      ) : (
        <>
          <ul className="max-w-3xl">
            {list.data.items.map((q) => (
              <li key={q.id} className="border-t border-line py-5">
                <h2 className="text-xl break-words">{q.name}</h2>
                <p className="text-muted">
                  {formatDayTime(q.createdAt, timezone)}, reference {q.reference},{' '}
                  <a className="link break-all" href={`mailto:${q.email}`}>
                    {q.email}
                  </a>
                </p>
                <p className="mt-2 break-words whitespace-pre-line">{q.message}</p>
                {q.reply ? (
                  <div className="mt-3 border-l-4 border-cobalt bg-wash px-4 py-3">
                    <p className="font-bold">Our answer</p>
                    <p className="break-words whitespace-pre-line">{q.reply}</p>
                  </div>
                ) : (
                  <Button
                    small
                    className="mt-3"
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
      <p className="mb-4 max-h-40 overflow-y-auto break-words whitespace-pre-line text-muted">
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
