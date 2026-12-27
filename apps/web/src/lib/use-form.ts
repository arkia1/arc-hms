'use client';

import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import type { z } from 'zod';
import { ApiError } from './api';

type Values = Record<string, string>;
type Errors<V> = Partial<Record<keyof V, string>>;

/**
 * Small form helper: checks the values with a shared Zod schema, shows errors next to the fields,
 * moves the focus to the first wrong field and blocks double submits.
 */
export function useForm<V extends Values, S extends z.ZodType>(options: {
  schema: S;
  initial: V;
  onSubmit: (values: z.output<S>) => Promise<void>;
}) {
  const { schema, initial, onSubmit } = options;
  const [values, setValues] = useState<V>(initial);
  const [errors, setErrors] = useState<Errors<V>>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function showErrors(found: Errors<V>) {
    setErrors(found);
    const first = Object.keys(initial).find((name) => found[name]);
    if (!first) return;
    const input = formRef.current?.elements.namedItem(first);
    if (input instanceof HTMLElement) input.focus();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setFailure(null);
    const result = schema.safeParse(values);
    if (!result.success) {
      const found: Errors<V> = {};
      for (const issue of result.error.issues) {
        const name = issue.path[0] as keyof V;
        found[name] ??= issue.message;
      }
      showErrors(found);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit(result.data);
    } catch (error) {
      setFailure(error);
      // The API checks everything again; show its field errors in the same place.
      if (error instanceof ApiError && error.fields.length > 0) {
        showErrors(Object.fromEntries(error.fields.map((f) => [f.field, f.message])) as Errors<V>);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return {
    values,
    errors,
    failure,
    submitting,
    setValue: (name: keyof V, value: string) => setValues((v) => ({ ...v, [name]: value })),
    reset: (next: V = initial) => {
      setValues(next);
      setErrors({});
      setFailure(null);
    },
    form: { ref: formRef, onSubmit: handleSubmit, noValidate: true },
    field: (name: keyof V & string) => ({
      name,
      value: values[name] ?? '',
      error: errors[name],
      onChange: (
        event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
      ) => {
        const { value } = event.target;
        setValues((v) => ({ ...v, [name]: value }));
        setErrors((e) => ({ ...e, [name]: undefined }));
      },
    }),
  };
}
