import type { Metadata } from 'next';

import { MentalHealthSupportPage } from '@/src/features/public/services/MentalHealthSupportPage';

export const metadata: Metadata = {
  title: 'Mental Health & Hormone Tracking | SheHealy',
  description:
    'Private mental health support and hormone tracking for women. Notice patterns across mood, energy, sleep, and your cycle, and connect with empathetic healers.',
};

export default function MentalHealthSupportRoute() {
  return <MentalHealthSupportPage />;
}
