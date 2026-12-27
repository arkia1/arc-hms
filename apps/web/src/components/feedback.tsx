'use client';

import { createContext, type ReactNode, useCallback, useContext, useState } from 'react';
import { ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/messages';
import { useClinic } from './clinic-context';
import { Button, Notice } from './ui';

/** Shows a failed request with a way to try again. */
export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const clinic = useClinic();
  return (
    <Notice tone="danger">
      <p>{errorMessage(error, clinic)}</p>
      {error instanceof ApiError && error.code === 'INTERNAL_ERROR' && error.requestId && (
        <p className="mt-1 text-sm">If you contact us, mention this number: {error.requestId}</p>
      )}
      {onRetry && (
        <Button small variant="secondary" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Notice>
  );
}

const ToastContext = createContext<((message: string) => void) | null>(null);

/** A short confirmation at the bottom of the screen, such as "Published". */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const show = useCallback((message: string) => {
    const id = Date.now();
    setToast({ id, message });
    setTimeout(() => setToast((current) => (current?.id === id ? null : current)), 5_000);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center"
      >
        {toast && (
          <p
            key={toast.id}
            className="rounded-control bg-primary px-5 py-3 font-semibold text-white"
          >
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): (message: string) => void {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast needs a ToastProvider');
  return show;
}
