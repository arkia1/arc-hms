import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { LoginForm } from '@/components/login-form';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Log in' };

export default function LoginPage() {
  return (
    <AuthShell title="Log in" intro="With an account you can book, see and cancel your visits.">
      <Suspense fallback={<Loading />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
