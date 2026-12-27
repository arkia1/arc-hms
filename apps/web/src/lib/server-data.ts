import type { Clinic } from '@cms/shared';
import { connection } from 'next/server';
import { cache } from 'react';
import { api } from './api';

/** Used only when the API cannot be reached, so pages can still explain what is wrong. */
export const FALLBACK_CLINIC: Clinic = {
  name: 'Clinic',
  tagline: '',
  description: '',
  phone: '',
  email: '',
  address: '',
  timezone: 'Asia/Famagusta',
  minLeadHours: 2,
  maxAdvanceDays: 60,
  maxActiveBookings: 3,
  cancelWindowHours: 24,
  openingHours: [],
};

/** Reads public data while a page is rendered on the server. null means: not reachable. */
export async function load<T>(path: string): Promise<T | null> {
  await connection();
  try {
    return await api<T>(path, { signal: AbortSignal.timeout(6_000) });
  } catch {
    return null;
  }
}

/** Shared by the layout and the page, so one request asks for it only once. */
export const loadClinic = cache(() => load<Clinic>('/clinic'));
