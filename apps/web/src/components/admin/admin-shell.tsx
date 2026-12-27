'use client';

import type { Profile } from '@cms/shared';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '../auth-context';
import { useClinic } from '../clinic-context';
import { RequireRole } from '../require-role';
import { Button } from '../ui';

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
      <main id="main" className="page flex-1 py-8 sm:py-10">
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
    <header className="bg-ink text-white">
      <div className="page flex flex-wrap items-center justify-between gap-x-6 gap-y-1 pt-4 pb-1">
        <Link href="/" className="text-lg font-extrabold focus-visible:outline-lemon">
          {clinic.name}
        </Link>
        {profile && (
          <div className="flex flex-wrap items-center gap-x-4">
            <Link
              href="/account"
              className="underline underline-offset-4 focus-visible:outline-lemon"
            >
              {profile.fullName || profile.email}
            </Link>
            <Button
              small
              className="border-transparent! bg-transparent! hover:underline focus-visible:outline-lemon!"
              onClick={() => void logOut()}
            >
              Log out
            </Button>
          </div>
        )}
      </div>
      {profile && (
        <nav aria-label="Staff area" className="page flex flex-wrap gap-x-1">
          {LINKS.filter((l) => !l.adminOnly || profile.role === 'admin').map(({ href, label }) => {
            const current = href === '/admin' ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                className="border-b-4 border-transparent px-3 py-2 font-semibold hover:border-white/50 focus-visible:outline-lemon aria-[current=page]:border-lemon"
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
