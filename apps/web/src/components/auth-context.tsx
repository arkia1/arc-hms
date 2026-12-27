'use client';

import type { Profile } from '@cms/shared';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api, ApiError } from '@/lib/api';
import { getAuthClient } from '@/lib/auth-client';

type AuthState =
  | { status: 'loading' }
  | { status: 'out' }
  | { status: 'in'; profile: Profile }
  | { status: 'error'; error: unknown };

type AuthContextValue = AuthState & {
  /** Reads the profile again, for example after a name change. */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Knows who is logged in. This only decides what to show; the API checks every request. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  const refresh = useCallback(async () => {
    const { data } = await getAuthClient().getSession();
    if (!data.session) {
      setState({ status: 'out' });
      return;
    }
    try {
      setState({ status: 'in', profile: await api<Profile>('/me') });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
        await getAuthClient().signOut({ scope: 'local' });
        setState({ status: 'out' });
      } else {
        setState({ status: 'error', error });
      }
    }
  }, []);

  useEffect(() => {
    let userId: string | null | undefined;
    const { data } = getAuthClient().onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null;
      // Token refreshes and tab changes fire this too; only a different person matters.
      if (next === userId) return;
      userId = next;
      // Supabase asks not to call it again inside this callback, so do it right after.
      setTimeout(() => void refresh(), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await getAuthClient().signOut({ scope: 'local' });
    setState({ status: 'out' });
  }, []);

  const value = useMemo(() => ({ ...state, refresh, signOut }), [state, refresh, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth needs an AuthProvider');
  return auth;
}
