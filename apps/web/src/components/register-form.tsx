'use client';

import { registerSchema } from '@cms/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { signUp } from '@/lib/auth-actions';
import { safePath } from '@/lib/safe-path';
import { useForm } from '@/lib/use-form';
import { useAuth } from './auth-context';
import { TextField } from './fields';
import { LoginFailure } from './login-form';
import { Button, Notice } from './ui';

export function RegisterForm() {
  const auth = useAuth();
  const router = useRouter();
  const next = safePath(useSearchParams().get('next')) ?? '/appointments';
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { form, field, submitting, failure } = useForm({
    schema: registerSchema,
    initial: { fullName: '', email: '', phone: '', password: '' },
    onSubmit: async (values) => {
      const loggedIn = await signUp(values, next);
      if (!loggedIn) setSentTo(values.email);
    },
  });

  useEffect(() => {
    if (auth.status === 'in') router.replace(next);
  }, [auth.status, next, router]);

  if (sentTo) {
    return (
      <Notice tone="good" title="Confirm your email address">
        <p>
          We sent a link to <strong>{sentTo}</strong>. Open it to finish your account. If you
          already have an account, log in instead.
        </p>
      </Notice>
    );
  }

  return (
    <>
      <form {...form} aria-label="Create an account" className="grid gap-5">
        {failure !== null && <LoginFailure failure={failure} />}
        <TextField label="Full name" autoComplete="name" {...field('fullName')} />
        <TextField label="Email address" type="email" autoComplete="username" {...field('email')} />
        <TextField
          label="Phone number"
          type="tel"
          autoComplete="tel"
          optional
          hint="We only call if something changes with your visit."
          {...field('phone')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          {...field('password')}
        />
        <Button
          type="submit"
          busy={submitting && 'Creating your account…'}
          className="justify-self-start"
        >
          Create account
        </Button>
      </form>
      <p>
        Already have an account?{' '}
        <Link className="link" href={`/login?next=${encodeURIComponent(next)}`}>
          Log in
        </Link>
      </p>
    </>
  );
}
