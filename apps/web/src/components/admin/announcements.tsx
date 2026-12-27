'use client';

import {
  type Announcement,
  announcementSchema,
  type AnnouncementStatus,
  type Page,
} from '@cms/shared';
import { useState } from 'react';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/time';
import { useApi } from '@/lib/use-api';
import { useForm } from '@/lib/use-form';
import { useClinic } from '../clinic-context';
import { ConfirmDialog, Dialog } from '../dialog';
import { ErrorNotice, useToast } from '../feedback';
import { TextArea, TextField } from '../fields';
import { Pagination } from '../pagination';
import { Button, Empty, Loading } from '../ui';

const LABEL: Record<AnnouncementStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};
const DONE: Record<AnnouncementStatus, string> = {
  draft: 'Saved as a draft',
  published: 'Published',
  archived: 'Archived',
};

export function Announcements() {
  const { timezone } = useClinic();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const list = useApi<Page<Announcement>>(`/announcements/manage?page=${page}&pageSize=10`);
  const [editing, setEditing] = useState<Announcement | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function setStatus(item: Announcement, status: AnnouncementStatus) {
    setError(null);
    try {
      await api(`/announcements/${item.id}`, { method: 'PATCH', body: { status } });
      toast(DONE[status]);
      list.reload();
    } catch (e) {
      setError(e);
    }
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1>News</h1>
        <Button onClick={() => setEditing('new')}>Write news</Button>
      </div>
      {error !== null && (
        <div className="mb-4">
          <ErrorNotice error={error} />
        </div>
      )}
      {list.error ? (
        <ErrorNotice error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading label="Loading news" />
      ) : list.data.total === 0 ? (
        <Empty title="No news yet">
          <p>Tell clients about holidays or changed hours.</p>
        </Empty>
      ) : (
        <>
          <ul>
            {list.data.items.map((item) => (
              <li
                key={item.id}
                className="grid gap-3 border-t border-line py-4 lg:grid-cols-[1fr_auto] lg:gap-8"
              >
                <div>
                  <h2 className="text-xl break-words">{item.title}</h2>
                  <p className="mt-1 text-muted">
                    {LABEL[item.status]}
                    {item.status !== 'draft' &&
                      item.publishedAt &&
                      `, first published on ${formatDate(item.publishedAt, timezone)}`}
                  </p>
                  <p className="mt-1 line-clamp-2 break-words">{item.body}</p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  {item.status !== 'published' && (
                    <Button
                      small
                      aria-label={`Publish: ${item.title}`}
                      onClick={() => void setStatus(item, 'published')}
                    >
                      Publish
                    </Button>
                  )}
                  {item.status === 'published' && (
                    <Button
                      small
                      variant="secondary"
                      aria-label={`Archive: ${item.title}`}
                      onClick={() => void setStatus(item, 'archived')}
                    >
                      Archive
                    </Button>
                  )}
                  <Button
                    small
                    variant="secondary"
                    aria-label={`Edit: ${item.title}`}
                    onClick={() => setEditing(item)}
                  >
                    Edit
                  </Button>
                  <Button
                    small
                    variant="quiet"
                    aria-label={`Delete: ${item.title}`}
                    onClick={() => setDeleting(item)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={list.data} onChange={setPage} />
        </>
      )}
      {editing && (
        <AnnouncementDialog
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            toast(message);
            list.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this news?"
          confirmLabel="Delete news"
          busyLabel="Deleting…"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api(`/announcements/${deleting.id}`, { method: 'DELETE' });
            setDeleting(null);
            toast('Deleted');
            list.reload();
          }}
        >
          <p>
            “{deleting.title}” is removed for good. To only hide it from clients, archive it
            instead.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

function AnnouncementDialog({
  item,
  onClose,
  onSaved,
}: {
  item: Announcement | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [publish, setPublish] = useState(false);
  const { form, field, submitting, failure } = useForm({
    schema: announcementSchema,
    initial: { title: item?.title ?? '', body: item?.body ?? '' },
    onSubmit: async (values) => {
      if (item) {
        await api(`/announcements/${item.id}`, { method: 'PATCH', body: values });
        onSaved('Changes saved');
      } else {
        const status = publish ? 'published' : 'draft';
        await api('/announcements', { method: 'POST', body: { ...values, status } });
        onSaved(DONE[status]);
      }
    },
  });
  return (
    <Dialog title={item ? 'Edit news' : 'Write news'} onClose={onClose}>
      <form {...form} className="grid gap-5">
        {failure !== null && <ErrorNotice error={failure} />}
        <TextField label="Title" {...field('title')} />
        <TextArea label="Text" rows={8} {...field('body')} />
        <div className="flex flex-wrap gap-3">
          {item ? (
            <Button type="submit" busy={submitting && 'Saving…'}>
              Save changes
            </Button>
          ) : (
            <>
              <Button
                type="submit"
                busy={submitting && publish && 'Publishing…'}
                disabled={submitting}
                onClick={() => setPublish(true)}
              >
                Publish
              </Button>
              <Button
                type="submit"
                variant="secondary"
                busy={submitting && !publish && 'Saving…'}
                disabled={submitting}
                onClick={() => setPublish(false)}
              >
                Save as draft
              </Button>
            </>
          )}
          <Button variant="quiet" onClick={onClose}>
            Go back
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
