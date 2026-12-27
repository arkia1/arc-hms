'use client';

import { type Profile, profileSchema } from '@cms/shared';
import { api } from '@/lib/api';
import { useForm } from '@/lib/use-form';
import { useAuth } from './auth-context';
import { ErrorNotice, useToast } from './feedback';
import { TextField } from './fields';
import { Button, ButtonLink } from './ui';

export function AccountForm({ profile }: { profile: Profile }) {
  const auth = useAuth();
  const toast = useToast();
  const { form, field, submitting, failure } = useForm({
    schema: profileSchema,
    initial: { fullName: profile.fullName, phone: profile.phone ?? '' },
    onSubmit: async (values) => {
      await api('/me', { method: 'PATCH', body: values });
      await auth.refresh();
      toast('Details saved');
    },
  });
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr] lg:gap-8">
      <form {...form} aria-label="My details" className="frame grid gap-5">
        {failure !== null && <ErrorNotice error={failure} />}
        <TextField label="Full name" autoComplete="name" {...field('fullName')} />
        <TextField
          label="Phone number"
          type="tel"
          autoComplete="tel"
          optional
          {...field('phone')}
        />
        <p>
          <span className="label mb-1 block">Email address</span>
          <span className="break-words">{profile.email}</span>
        </p>
        <Button type="submit" busy={submitting && 'Saving…'} className="justify-self-start">
          Save details
        </Button>
      </form>
      <section className="card">
        <h2 className="mb-4">Password</h2>
        <ButtonLink variant="secondary" href="/reset-password">
          Change password
        </ButtonLink>
      </section>
    </div>
  );
}
