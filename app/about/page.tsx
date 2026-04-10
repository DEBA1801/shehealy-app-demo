import type { Metadata } from 'next';

import { AboutPage } from '@/src/features/public/about/AboutPage';

export const metadata: Metadata = {
  title: 'About SheHealy',
  description:
    'Learn about SheHealy, a women-focused healthcare platform built around compassionate, private, and personalized care.',
};

export default function AboutRoute() {
  return <AboutPage />;
}
