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
import { Badge, Button, Empty, Loading, PageTitle } from '../ui';

const LABEL: Record<AnnouncementStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};
const STATUS_CLASS: Record<AnnouncementStatus, string> = {
  draft: 'bg-warning-soft text-on-warning-soft',
  published: 'bg-primary-soft text-on-primary-soft',
  archived: 'bg-tint text-muted',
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
      <PageTitle
        title="News"
        aside={<Button onClick={() => setEditing('new')}>Write news</Button>}
      />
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
        <div className="frame">
          <Empty title="No news yet">
            <p>Tell clients about holidays or changed hours.</p>
          </Empty>
        </div>
      ) : (
        <>
          <ul className="frame divide-y divide-line">
            {list.data.items.map((item) => (
              <li
                key={item.id}
                className="grid gap-4 py-6 first:pt-0 last:pb-0 lg:grid-cols-[1fr_auto] lg:gap-8"
              >
                <div>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Badge className={STATUS_CLASS[item.status]}>{LABEL[item.status]}</Badge>
                    {item.status !== 'draft' && item.publishedAt && (
                      <span className="label text-secondary">
                        First published on {formatDate(item.publishedAt, timezone)}
                      </span>
                    )}
                  </p>
                  <h2 className="mt-2 text-xl font-semibold break-words">{item.title}</h2>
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
