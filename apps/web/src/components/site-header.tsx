'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from './auth-context';
import { useClinic } from './clinic-context';
import { Button, ButtonLink } from './ui';

const LINKS = [
  { href: '/services', label: 'Services' },
  { href: '/announcements', label: 'News' },
  { href: '/contact', label: 'Contact' },
];

export function SiteHeader() {
  const clinic = useClinic();
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  // The menu belongs to the page it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;

  const role = auth.status === 'in' ? auth.profile.role : null;
  const personal =
    role === 'client'
      ? [
          { href: '/appointments', label: 'My appointments' },
          { href: '/account', label: 'My details' },
        ]
      : role
        ? [{ href: '/admin', label: 'Staff area' }]
        : [];

  async function logOut() {
    await auth.signOut();
    router.push('/');
  }

  return (
    <header className="border-b border-line">
      <div className="page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
        <Link href="/" className="text-xl font-extrabold tracking-tight text-cobalt">
          {clinic.name}
        </Link>
        <Button
          small
          variant="secondary"
          className="lg:hidden"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpenOn(open ? null : pathname)}
        >
          {open ? 'Close menu' : 'Menu'}
        </Button>
        <nav
          id="site-menu"
          aria-label="Main"
          className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-1 pt-2 lg:flex lg:w-auto lg:flex-row lg:items-center lg:gap-1 lg:pt-0`}
        >
          {[...LINKS, ...personal].map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname.startsWith(href) ? 'page' : undefined}
              className="rounded-control px-3 py-2 font-semibold hover:bg-wash aria-[current=page]:bg-lemon-soft"
            >
              {label}
            </Link>
          ))}
          {role ? (
            <Button small variant="quiet" className="self-start" onClick={() => void logOut()}>
              Log out
            </Button>
          ) : (
            <Link href="/login" className="rounded-control px-3 py-2 font-semibold hover:bg-wash">
              Log in
            </Link>
          )}
          {role !== 'staff' && role !== 'admin' && (
            <ButtonLink small href="/book" className="mt-2 lg:mt-0 lg:ml-2">
              Book a visit
            </ButtonLink>
          )}
        </nav>
      </div>
    </header>
  );
}
