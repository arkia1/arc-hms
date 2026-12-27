'use client';

import type { Profile } from '@cms/shared';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '../auth-context';
import { useClinic } from '../clinic-context';
import { Logo } from '../logo';
import { RequireRole } from '../require-role';
import { Badge, ButtonLink } from '../ui';

const LINKS = [
  { href: '/admin', label: 'Today', adminOnly: false },
  { href: '/admin/appointments', label: 'Appointments', adminOnly: false },
  { href: '/admin/slots', label: 'Time slots', adminOnly: false },
  { href: '/admin/inquiries', label: 'Questions', adminOnly: false },
  { href: '/admin/announcements', label: 'News', adminOnly: false },
  { href: '/admin/settings', label: 'Settings', adminOnly: true },
  { href: '/admin/users', label: 'Users', adminOnly: true },
];

/** Header and menu of the staff area. Only staff and admins get past it. */
export function AdminShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const profile = auth.status === 'in' && auth.profile.role !== 'client' ? auth.profile : null;
  return (
    <>
      <AdminHeader profile={profile} />
      <main id="main" className="page page-space flex-1">
        <RequireRole roles={['staff', 'admin']}>{() => children}</RequireRole>
      </main>
    </>
  );
}

function AdminHeader({ profile }: { profile: Profile | null }) {
  const clinic = useClinic();
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  async function logOut() {
    await auth.signOut();
    router.push('/');
  }

  return (
    <header className="border-b border-line bg-card">
      <div className="page flex flex-wrap items-center justify-between gap-x-6 gap-y-1 pt-3">
        <div className="flex flex-wrap items-center gap-x-4">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2.5 text-lg leading-tight font-semibold text-primary"
          >
            <Logo />
            {clinic.name}
          </Link>
          <Badge>Staff area</Badge>
        </div>
        {profile && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/account" className="label py-3 text-primary underline underline-offset-4">
              {profile.fullName || profile.email}
            </Link>
            <button
              type="button"
              className="label caps py-3 underline-offset-8 hover:text-primary hover:underline"
              onClick={() => void logOut()}
            >
              Log out
            </button>
            <ButtonLink small variant="secondary" href="/">
              Public site
            </ButtonLink>
          </div>
        )}
      </div>
      {profile && (
        <nav aria-label="Staff area" className="page flex flex-wrap gap-x-6 pt-1 pb-1.5">
          {LINKS.filter((l) => !l.adminOnly || profile.role === 'admin').map(({ href, label }) => {
            const current = href === '/admin' ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                className="label caps py-3 underline-offset-8 hover:text-primary hover:underline aria-[current=page]:text-primary aria-[current=page]:underline aria-[current=page]:decoration-2"
              >
                {label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
