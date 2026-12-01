import type { Metadata } from 'next';
import BackToTopButton from '@/src/shared/components/BackToTopButton';
import { TrackingConsentManager } from '@/src/shared/components/TrackingConsentManager';
import './globals.css';

export const metadata: Metadata = {
  title: 'SheHealy',
  description: 'Women-focused digital mental health platform',
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        {children}
        <BackToTopButton />
        <TrackingConsentManager />
      </body>
    </html>
  );
}
