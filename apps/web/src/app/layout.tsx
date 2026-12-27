import type { Metadata, Viewport } from 'next';
import { Atkinson_Hyperlegible_Next } from 'next/font/google';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/components/auth-context';
import { ClinicProvider } from '@/components/clinic-context';
import { ToastProvider } from '@/components/feedback';
import { FALLBACK_CLINIC, loadClinic } from '@/lib/server-data';
import './globals.css';

// Designed for readers with low vision, which suits a clinic for every age.
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-atkinson',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const clinic = (await loadClinic()) ?? FALLBACK_CLINIC;
  return {
    title: { default: clinic.name, template: `%s | ${clinic.name}` },
    description: clinic.tagline || 'Book your appointment online.',
  };
}

export const viewport: Viewport = { themeColor: '#1f4fa3' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const clinic = (await loadClinic()) ?? FALLBACK_CLINIC;
  return (
    <html lang="en" className={atkinson.variable}>
      <body className="flex min-h-dvh flex-col font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-white focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <ClinicProvider clinic={clinic}>
          <AuthProvider>
            <ToastProvider>{children}</ToastProvider>
          </AuthProvider>
        </ClinicProvider>
      </body>
    </html>
  );
}
