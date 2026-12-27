'use client';

import { inquirySchema, type InquiryReceipt } from '@cms/shared';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useForm } from '@/lib/use-form';
import { ErrorNotice } from './feedback';
import { TextArea, TextField } from './fields';
import { Button, Notice } from './ui';

/** Sent from the browser straight to the API, so the hourly limit counts per visitor. */
export function ContactForm() {
  const [receipt, setReceipt] = useState<InquiryReceipt | null>(null);
  const trap = useRef<HTMLInputElement>(null);
  const { form, field, submitting, failure, reset } = useForm({
    schema: inquirySchema,
    initial: { name: '', email: '', message: '' },
    onSubmit: async (values) => {
      const website = trap.current?.value;
      setReceipt(
        await api<InquiryReceipt>('/inquiries', {
          method: 'POST',
          body: { ...values, ...(website ? { website } : {}) },
        }),
      );
    },
  });

  if (receipt) {
    return (
      <Notice tone="good" title="We received your question">
        <p>
          Your reference number is <strong>{receipt.reference}</strong>. We reply by email, usually
          within one working day.
        </p>
        <Button
          small
          variant="secondary"
          className="mt-3"
          onClick={() => {
            reset();
            setReceipt(null);
          }}
        >
          Ask another question
        </Button>
      </Notice>
    );
  }

  return (
    <form {...form} aria-label="Ask a question" className="grid max-w-xl gap-5">
      {failure !== null && <ErrorNotice error={failure} />}
      <TextField label="Your name" autoComplete="name" {...field('name')} />
      <TextField label="Email address" type="email" autoComplete="email" {...field('email')} />
      <TextArea label="Your question" rows={6} {...field('message')} />
      {/* People never see this field. Spam bots fill it in and are ignored. */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label>
          Website
          <input ref={trap} name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Button type="submit" busy={submitting && 'Sending…'} className="justify-self-start">
        Send question
      </Button>
    </form>
  );
}
