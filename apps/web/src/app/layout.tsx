import type { Metadata, Viewport } from 'next';
import { Caveat, JetBrains_Mono, Newsreader } from 'next/font/google';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/components/auth-context';
import { ClinicProvider } from '@/components/clinic-context';
import { ToastProvider } from '@/components/feedback';
import { FALLBACK_CLINIC, loadClinic } from '@/lib/server-data';
import './globals.css';

// Newsreader is for reading, JetBrains Mono for labels and times, Caveat for a short note.
const newsreader = Newsreader({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-newsreader',
  display: 'swap',
});
const jetbrains = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-jetbrains',
  display: 'swap',
});
const caveat = Caveat({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-caveat',
  display: 'swap',
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const clinic = (await loadClinic()) ?? FALLBACK_CLINIC;
  return {
    title: { default: clinic.name, template: `%s | ${clinic.name}` },
    description: clinic.tagline || 'Book your appointment online.',
  };
}

export const viewport: Viewport = { themeColor: '#f4f4f1' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const clinic = (await loadClinic()) ?? FALLBACK_CLINIC;
  return (
    <html lang="en" className={`${newsreader.variable} ${jetbrains.variable} ${caveat.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-card focus:px-4 focus:py-2"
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
