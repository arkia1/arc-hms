'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

interface Result<T> {
  key: string;
  data?: T;
  error?: unknown;
}

export interface ApiState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** Loads again and keeps showing the old data until the new data is there. */
  reload: () => void;
}

/** Loads data for a component. Pass null to wait. */
export function useApi<T>(path: string | null): ApiState<T> {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key: path, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ key: path, error });
      },
    );
    return () => controller.abort();
  }, [path, version]);

  const current = result && result.key === path ? result : null;
  return {
    data: current?.data,
    error: current?.error,
    loading: path !== null && !current,
    reload: useCallback(() => setVersion((v) => v + 1), []),
  };
}
