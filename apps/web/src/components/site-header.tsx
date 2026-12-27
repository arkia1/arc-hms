'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from './auth-context';
import { useClinic } from './clinic-context';
import { Logo } from './logo';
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

  const linkClass =
    'label caps rounded-control py-3 underline-offset-8 hover:text-primary hover:underline ' +
    'aria-[current=page]:text-primary aria-[current=page]:underline';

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

  const canBook = role !== 'staff' && role !== 'admin';

  async function logOut() {
    await auth.signOut();
    router.push('/');
  }

  return (
    <header className="border-b border-line bg-surface">
      <div className="page flex flex-wrap items-center justify-between gap-x-3 py-3">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2.5 text-lg leading-tight font-semibold text-primary"
        >
          <Logo />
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
          className={`${open ? 'flex' : 'hidden'} mt-3 w-full flex-col border-t border-line pt-2 lg:mt-0 lg:flex lg:w-auto lg:flex-row lg:items-center lg:gap-6 lg:border-t-0 lg:pt-0`}
        >
          {[...LINKS, ...personal].map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname.startsWith(href) ? 'page' : undefined}
              className={linkClass}
            >
              {label}
            </Link>
          ))}
          {role ? (
            <button
              type="button"
              className={`${linkClass} self-start lg:self-auto`}
              onClick={() => void logOut()}
            >
              Log out
            </button>
          ) : (
            <Link href="/login" className={linkClass}>
              Log in
            </Link>
          )}
          {canBook && (
            <ButtonLink href="/book" className="my-2 lg:my-0">
              Book a visit
            </ButtonLink>
          )}
        </nav>
      </div>
    </header>
  );
}
