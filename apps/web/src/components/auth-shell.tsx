import type { ReactNode } from 'react';
import { PageTitle } from './ui';

export function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="max-w-md">
      <PageTitle title={title}>{intro}</PageTitle>
      <div className="grid gap-5">{children}</div>
    </div>
  );
}
