'use client';

import type { Clinic } from '@cms/shared';
import { createContext, type ReactNode, useContext } from 'react';

const ClinicContext = createContext<Clinic | null>(null);

export function ClinicProvider({ clinic, children }: { clinic: Clinic; children: ReactNode }) {
  return <ClinicContext.Provider value={clinic}>{children}</ClinicContext.Provider>;
}

export function useClinic(): Clinic {
  const clinic = useContext(ClinicContext);
  if (!clinic) throw new Error('useClinic needs a ClinicProvider');
  return clinic;
}
