import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { ForgotPasswordForm } from '@/components/password-forms';
import { Loading } from '@/components/ui';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      intro="Enter your email address and we send you a link."
    >
      <Suspense fallback={<Loading />}>
        <ForgotPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
