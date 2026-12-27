'use client';

import type { Profile, Role } from '@cms/shared';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useAuth } from './auth-context';
import { ErrorNotice } from './feedback';
import { ButtonLink, Loading, Notice } from './ui';

/**
 * Shows a page only to the right people. This is for convenience: the API checks the role
 * again on every request, so nobody gets data by going around it.
 */
export function RequireRole({
  roles,
  children,
}: {
  roles: Role[];
  children: (profile: Profile) => ReactNode;
}) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    if (auth.status !== 'out') return;
    const here = search ? `${pathname}?${search}` : pathname;
    router.replace(`/login?next=${encodeURIComponent(here)}`);
  }, [auth.status, pathname, router, search]);

  if (auth.status === 'error') {
    return <ErrorNotice error={auth.error} onRetry={() => void auth.refresh()} />;
  }
  if (auth.status !== 'in') return <Loading />;
  if (!roles.includes(auth.profile.role)) {
    const staff = auth.profile.role !== 'client';
    return (
      <Notice tone="warning" title="This page is not part of your account">
        <p>
          {staff
            ? 'Staff accounts work in the staff area.'
            : 'Only clinic staff can open this page.'}
        </p>
        <ButtonLink small variant="secondary" className="mt-3" href={staff ? '/admin' : '/'}>
          {staff ? 'Go to the staff area' : 'Go to the home page'}
        </ButtonLink>
      </Notice>
    );
  }
  return children(auth.profile);
}
