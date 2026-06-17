import type { Metadata } from 'next';

import { MentalHealthSupportPage } from '@/src/features/public/services/MentalHealthSupportPage';

export const metadata: Metadata = {
  title: 'Mental Health Support | SheHealy',
  description:
    'Private, safe, and professional mental health support for women. Connect with empathetic healers and explore personalized wellness plans.',
};

export default function MentalHealthSupportRoute() {
  return <MentalHealthSupportPage />;
}
