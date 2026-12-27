'use client';

import { type Page, type Profile, type Role, ROLES } from '@cms/shared';
import { type FormEvent, useState } from 'react';
import { api, toQuery } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { ConfirmDialog } from '../dialog';
import { ErrorNotice, useToast } from '../feedback';
import { SelectField, TextField } from '../fields';
import { Pagination } from '../pagination';
import { RequireRole } from '../require-role';
import { Button, Empty, Loading, PageTitle } from '../ui';

const ROLE_LABEL: Record<Role, string> = { client: 'Client', staff: 'Staff', admin: 'Admin' };
const ROLE_TEXT: Record<Role, string> = {
  client: 'They can only book and see their own visits.',
  staff: 'They can see all bookings and questions, and manage slots and news.',
  admin: 'They can do everything, including settings and roles.',
};

export function Users() {
  return <RequireRole roles={['admin']}>{(me) => <UserList me={me} />}</RequireRole>;
}

function UserList({ me }: { me: Profile }) {
  const toast = useToast();
  const [draft, setDraft] = useState({ search: '', role: '' });
  const [filters, setFilters] = useState(draft);
  const [page, setPage] = useState(1);
  const list = useApi<Page<Profile>>(
    `/users${toQuery({ ...filters, search: filters.search.trim(), page })}`,
  );
  const [change, setChange] = useState<{ user: Profile; role: Role } | null>(null);

  function apply(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setFilters(draft);
  }

  return (
    <>
      <PageTitle title="Users">
        <p>
          New colleagues create an account on the website first. Then you give them the staff role
          here.
        </p>
      </PageTitle>
      <form
        onSubmit={apply}
        aria-label="Filter users"
        className="card mb-6 grid items-end gap-4 sm:grid-cols-[2fr_1fr_auto]"
      >
        <TextField
          label="Name or email"
          type="search"
          value={draft.search}
          onChange={(e) => setDraft((d) => ({ ...d, search: e.target.value }))}
        />
        <SelectField
          label="Role"
          value={draft.role}
          options={[
            { value: '', label: 'All' },
            ...ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] })),
          ]}
          onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))}
        />
        <Button type="submit">Show</Button>
      </form>
      {list.error ? (
        <ErrorNotice error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading label="Loading users" />
      ) : list.data.total === 0 ? (
        <div className="frame">
          <Empty title="No users match" />
        </div>
      ) : (
        <>
          <ul className="frame divide-y divide-line">
            {list.data.items.map((user) => (
              <li
                key={user.id}
                className="grid items-center gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1fr_12rem]"
              >
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold break-words">
                    {user.fullName || 'No name'}
                  </h2>
                  <p className="label mt-0.5 break-all text-secondary">{user.email}</p>
                </div>
                {user.id === me.id ? (
                  <p>
                    {ROLE_LABEL[user.role]} <span className="text-muted">(you)</span>
                  </p>
                ) : (
                  <select
                    className="control"
                    aria-label={`Role of ${user.fullName || user.email}`}
                    value={user.role}
                    onChange={(e) => setChange({ user, role: e.target.value as Role })}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={list.data} onChange={setPage} />
        </>
      )}
      {change && (
        <ConfirmDialog
          title={`Change role to ${ROLE_LABEL[change.role].toLowerCase()}?`}
          confirmLabel="Change role"
          busyLabel="Saving…"
          onClose={() => setChange(null)}
          onConfirm={async () => {
            await api(`/users/${change.user.id}/role`, {
              method: 'PATCH',
              body: { role: change.role },
            });
            setChange(null);
            toast('Role changed');
            list.reload();
          }}
        >
          <p>
            <strong>{change.user.fullName || change.user.email}</strong>: {ROLE_TEXT[change.role]}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
