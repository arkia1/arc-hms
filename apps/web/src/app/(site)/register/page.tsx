import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { RegisterForm } from '@/components/register-form';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Create an account' };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create an account"
      intro="With an account you can book, see and cancel your visits."
    >
      <Suspense fallback={<Loading />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
