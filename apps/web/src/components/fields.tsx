'use client';

import { type ChangeEvent, type ComponentProps, type ReactNode, useId } from 'react';

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  optional?: boolean;
}

function Wrapper({
  id,
  label,
  hint,
  error,
  optional,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mb-1.5 text-[0.95rem] text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const describe = (id: string, hint: ReactNode, error?: string) =>
  [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;

export function TextField({
  label,
  hint,
  error,
  optional = false,
  className = '',
  ...input
}: FieldProps & ComponentProps<'input'>) {
  const id = useId();
  return (
    <Wrapper id={id} {...{ label, hint, error, optional }}>
      <input
        id={id}
        className={`control ${className}`}
        aria-invalid={!!error}
        aria-describedby={describe(id, hint, error)}
        {...input}
      />
    </Wrapper>
  );
}

export function TextArea({
  label,
  hint,
  error,
  optional = false,
  rows = 5,
  ...input
}: FieldProps & ComponentProps<'textarea'>) {
  const id = useId();
  return (
    <Wrapper id={id} {...{ label, hint, error, optional }}>
      <textarea
        id={id}
        rows={rows}
        className="control"
        aria-invalid={!!error}
        aria-describedby={describe(id, hint, error)}
        {...input}
      />
    </Wrapper>
  );
}

export function SelectField({
  label,
  hint,
  error,
  options,
  onChange,
  ...select
}: FieldProps &
  Omit<ComponentProps<'select'>, 'onChange'> & {
    options: { value: string; label: string }[];
    onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  }) {
  const id = useId();
  return (
    <Wrapper id={id} {...{ label, hint, error }}>
      <select
        id={id}
        className="control"
        aria-describedby={describe(id, hint, error)}
        onChange={onChange}
        {...select}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Wrapper>
  );
}
