'use client';

import { forgotPasswordSchema, resetPasswordSchema } from '@cms/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { changePassword, requestPasswordReset } from '@/lib/auth-actions';
import { useForm } from '@/lib/use-form';
import { useAuth } from './auth-context';
import { ErrorNotice, useToast } from './feedback';
import { TextField } from './fields';
import { LoginFailure } from './login-form';
import { Button, ButtonLink, Loading, Notice } from './ui';

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const { form, field, submitting, failure } = useForm({
    schema: forgotPasswordSchema,
    initial: { email: '' },
    onSubmit: async ({ email }) => {
      await requestPasswordReset(email);
      setSent(true);
    },
  });

  // The same answer for every address, so nobody can find out who has an account.
  if (sent) {
    return (
      <Notice tone="good" title="Check your inbox">
        <p>If there is an account with this address, we sent a link to choose a new password.</p>
      </Notice>
    );
  }
  return (
    <form {...form} aria-label="Forgot password" className="grid gap-5">
      {failure !== null && <LoginFailure failure={failure} />}
      <TextField label="Email address" type="email" autoComplete="username" {...field('email')} />
      <Button type="submit" busy={submitting && 'Sending…'} className="justify-self-start">
        Send me a link
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const auth = useAuth();
  const router = useRouter();
  const toast = useToast();
  const { form, field, submitting, failure } = useForm({
    schema: resetPasswordSchema,
    initial: { password: '', repeat: '' },
    onSubmit: async ({ password }) => {
      await changePassword(password);
      toast('Password changed');
      router.push('/');
    },
  });

  // The link in the email logs the person in. Without that, there is nothing to change.
  if (auth.status === 'loading') return <Loading />;
  if (auth.status === 'error') {
    return <ErrorNotice error={auth.error} onRetry={() => void auth.refresh()} />;
  }
  if (auth.status === 'out') {
    return (
      <Notice tone="warning" title="This link does not work any more">
        <p>Links can be used once and stop working after an hour.</p>
        <ButtonLink small variant="secondary" className="mt-3" href="/forgot-password">
          Get a new link
        </ButtonLink>
      </Notice>
    );
  }
  return (
    <form {...form} aria-label="Choose a new password" className="grid gap-5">
      {failure !== null && <LoginFailure failure={failure} />}
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        {...field('password')}
      />
      <TextField
        label="Repeat the new password"
        type="password"
        autoComplete="new-password"
        {...field('repeat')}
      />
      <Button type="submit" busy={submitting && 'Saving…'} className="justify-self-start">
        Save password
      </Button>
    </form>
  );
}
