import type { Metadata } from 'next';
import './globals.css';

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
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
