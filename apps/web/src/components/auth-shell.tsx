import type { ReactNode } from 'react';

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
    <div className="mx-auto grid max-w-5xl items-start gap-6 lg:grid-cols-[5fr_7fr] lg:gap-10">
      <div className="lg:pt-8">
        <h1>{title}</h1>
        {intro && <p className="mt-3 text-lg text-pretty">{intro}</p>}
      </div>
      <div className="frame grid gap-5">{children}</div>
    </div>
  );
}
