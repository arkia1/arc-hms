'use client';

import { loginSchema } from '@cms/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { logIn, LoginError, resendConfirmation } from '@/lib/auth-actions';
import { safePath } from '@/lib/safe-path';
import { useForm } from '@/lib/use-form';
import { useAuth } from './auth-context';
import { ErrorNotice } from './feedback';
import { TextField } from './fields';
import { Button, Notice } from './ui';

export function LoginForm() {
  const auth = useAuth();
  const router = useRouter();
  const next = safePath(useSearchParams().get('next'));
  const [resent, setResent] = useState(false);
  const { form, field, values, submitting, failure } = useForm({
    schema: loginSchema,
    initial: { email: '', password: '' },
    onSubmit: async ({ email, password }) => {
      setResent(false);
      await logIn(email, password);
    },
  });

  const role = auth.status === 'in' ? auth.profile.role : null;
  useEffect(() => {
    if (role) router.replace(next ?? (role === 'client' ? '/appointments' : '/admin'));
  }, [role, next, router]);

  return (
    <>
      <form {...form} aria-label="Log in" className="grid gap-5">
        {resent ? (
          <Notice tone="good">
            <p>We sent the link again. Check your inbox.</p>
          </Notice>
        ) : (
          failure !== null && <LoginFailure failure={failure} />
        )}
        {auth.status === 'error' && <ErrorNotice error={auth.error} />}
        {failure instanceof LoginError && failure.code === 'email_not_confirmed' && !resent && (
          <Button
            small
            variant="secondary"
            className="justify-self-start"
            onClick={() =>
              void resendConfirmation(values.email, next ?? '/appointments').then(() =>
                setResent(true),
              )
            }
          >
            Send the link again
          </Button>
        )}
        <TextField label="Email address" type="email" autoComplete="username" {...field('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          {...field('password')}
        />
        <Button
          type="submit"
          busy={(submitting || role !== null) && 'Logging in…'}
          className="justify-self-start"
        >
          Log in
        </Button>
      </form>
      <p>
        <Link className="link" href="/forgot-password">
          I forgot my password
        </Link>
      </p>
      <p>
        New here?{' '}
        <Link
          className="link"
          href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}
        >
          Create an account
        </Link>
      </p>
    </>
  );
}

export function LoginFailure({ failure }: { failure: unknown }) {
  if (!(failure instanceof LoginError)) return <ErrorNotice error={failure} />;
  return (
    <Notice tone="danger">
      <p>{failure.message}</p>
    </Notice>
  );
}
