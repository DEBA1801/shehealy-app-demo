import type { Metadata } from 'next';
import Script from 'next/script';
import { Suspense } from 'react';
import BackToTopButton from '@/src/shared/components/BackToTopButton';
import { MetaPixel } from '@/src/shared/components/MetaPixel';
import './globals.css';

const GOOGLE_ANALYTICS_ID = 'G-L8ESEHHJ67';

export const metadata: Metadata = {
  title: 'SheHealy',
  description: 'Women-focused digital mental health platform',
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
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GOOGLE_ANALYTICS_ID}');
          `}
        </Script>
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
      </body>
    </html>
  );
}
