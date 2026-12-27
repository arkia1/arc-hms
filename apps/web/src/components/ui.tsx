import type { AppointmentStatus } from '@cms/shared';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'quiet';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-cobalt text-white border-cobalt hover:bg-cobalt-deep',
  secondary: 'bg-white text-cobalt border-cobalt hover:bg-wash',
  danger: 'bg-danger text-white border-danger hover:brightness-90',
  quiet: 'bg-transparent text-cobalt border-transparent underline underline-offset-4 hover:bg-wash',
};

const buttonClass = (variant: Variant, small: boolean, className = '') =>
  `inline-flex items-center justify-center rounded-control border font-semibold text-center ` +
  `disabled:opacity-55 disabled:cursor-not-allowed ` +
  `${small ? 'min-h-10 px-3 py-1.5 text-[0.95rem]' : 'min-h-12 px-5 py-2.5'} ${VARIANTS[variant]} ${className}`;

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
  info: 'bg-wash border-cobalt',
  good: 'bg-good-soft border-good',
  warning: 'bg-lemon-soft border-lemon',
  danger: 'bg-danger-soft border-danger',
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
      className={`border-l-4 px-4 py-3 ${TONES[tone]}`}
    >
      {title && <p className="font-bold">{title}</p>}
      {children}
    </div>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <p role="status" className="py-8 text-muted">
      {label}…
    </p>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-y border-line py-8">
      <p className="text-lg font-bold">{title}</p>
      {children && <div className="mt-1 text-muted">{children}</div>}
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8 max-w-2xl">
      <h1>{title}</h1>
      {children && <div className="mt-3 text-lg text-muted">{children}</div>}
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
  pending: 'bg-lemon-soft text-ink',
  confirmed: 'bg-good-soft text-good',
  rejected: 'bg-danger-soft text-danger',
  cancelled: 'bg-wash text-muted',
  completed: 'bg-wash text-cobalt',
  no_show: 'bg-wash text-muted',
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span
      className={`inline-block rounded-control px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${STATUS_CLASS[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
