import type { AppointmentStatus } from '@cms/shared';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'quiet';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-white border-primary hover:bg-secondary hover:border-secondary',
  secondary: 'bg-card text-primary border-primary hover:bg-tint',
  danger: 'bg-card text-danger border-danger hover:bg-danger-soft',
  quiet:
    'bg-transparent text-primary border-transparent underline underline-offset-4 hover:bg-tint',
};

const buttonClass = (variant: Variant, small: boolean, className = '') =>
  `label caps inline-flex items-center justify-center rounded-control border font-semibold ` +
  `text-center transition-colors disabled:opacity-55 disabled:cursor-not-allowed ` +
  `${small ? 'min-h-10 px-3.5 py-1.5' : 'min-h-11 px-6 py-2 text-[0.8rem]'} ${VARIANTS[variant]} ${className}`;

type ButtonProps = ComponentProps<'button'> & {
  variant?: Variant;
  small?: boolean;
  /** Shows this text and blocks the button while something is being saved. */
  busy?: string | false;
};

export function Button({
  variant = 'primary',
  small = false,
  busy = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, small, className)}
      disabled={disabled || !!busy}
      {...rest}
    >
      {busy || children}
    </button>
  );
}

export function ButtonLink({
  variant = 'primary',
  small = false,
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; small?: boolean }) {
  return <Link className={buttonClass(variant, small, className)} {...rest} />;
}

const TONES = {
  info: 'bg-tint border-line text-ink',
  good: 'bg-primary-soft border-primary text-on-primary-soft',
  warning: 'bg-warning-soft border-warning text-on-warning-soft',
  danger: 'bg-danger-soft border-danger text-on-danger-soft',
};

/** A message in the page. Errors are read out by screen readers at once. */
export function Notice({
  tone = 'info',
  title,
  children,
}: {
  tone?: keyof typeof TONES;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-control border px-4 py-3 ${TONES[tone]}`}
    >
      {title && <p className="text-lg font-semibold">{title}</p>}
      {children}
    </div>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <p role="status" className="label py-8 text-muted">
      {label}…
    </p>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="py-6">
      <p className="text-lg font-semibold text-primary">{title}</p>
      {children && <div className="mt-1 text-muted">{children}</div>}
    </div>
  );
}

/**
 * The top of a page. `band` puts it on a strip of its own, for the public pages with linen
 * underneath. `aside` stands on the right, for example a button.
 */
export function PageTitle({
  title,
  children,
  aside,
  band = false,
}: {
  title: string;
  children?: ReactNode;
  aside?: ReactNode;
  band?: boolean;
}) {
  return (
    <div
      className={`mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 ${
        band ? 'band band-ruled band-first pb-8 sm:mb-12 sm:pb-12' : 'border-b border-line pb-6'
      }`}
    >
      <div className="max-w-2xl">
        <h1 className={band ? 'display' : undefined}>{title}</h1>
        {children && <div className="mt-3 text-lg text-pretty">{children}</div>}
      </div>
      {aside}
    </div>
  );
}

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pending: 'Waiting for confirmation',
  confirmed: 'Confirmed',
  rejected: 'Not accepted',
  cancelled: 'Cancelled',
  completed: 'Completed',
  no_show: 'Did not attend',
};

const STATUS_CLASS: Record<AppointmentStatus, string> = {
  pending: 'bg-warning-soft text-on-warning-soft',
  confirmed: 'bg-primary-soft text-on-primary-soft',
  rejected: 'bg-danger-soft text-on-danger-soft',
  cancelled: 'bg-tint text-muted',
  completed: 'bg-tint text-primary',
  no_show: 'bg-tint text-muted',
};

export function Badge({ className = 'bg-tint text-ink', children }: ComponentProps<'span'>) {
  return (
    <span className={`label caps inline-block rounded-control px-2 py-1 ${className}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <Badge className={STATUS_CLASS[status]}>{STATUS_LABEL[status]}</Badge>;
}
