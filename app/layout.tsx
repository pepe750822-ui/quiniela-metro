import type { Metadata } from 'next';
import { Barlow_Condensed, Inter } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import InstallBanner from '@/components/InstallBanner';
import Providers from '@/components/Providers';
import UpdateLastSeen from '@/components/UpdateLastSeen';
import { Toaster } from 'sonner';

const barlow = Barlow_Condensed({
  weight: ['600', '700', '800'],
  subsets: ['latin'],
  variable: '--font-barlow',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Quiniela Metro — NFL y Liga MX',
  description: 'Quiniela multideporte: predice NFL Playoffs y Liga MX y gana el pozo con tus compañeros del Metro.',
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning className={`${barlow.variable} ${inter.variable}`}>
      <head>
        <meta name="theme-color" content="#8A1538" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/icons/favicon-32-v4.png" type="image/png" sizes="32x32" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon-v4.png" sizes="180x180" />
        <link rel="shortcut icon" href="/favicon.ico" />
      </head>
      <body
        className="bg-base min-h-screen pb-[calc(72px+env(safe-area-inset-bottom))]"
        style={{ color: 'var(--ink)', fontFamily: 'var(--font-sans)' }}
      >
        <Providers>
          <InstallBanner />
          <UpdateLastSeen />
          {children}
          <Navbar />
          <Toaster position="top-center" richColors />
        </Providers>
      </body>
    </html>
  );
}
