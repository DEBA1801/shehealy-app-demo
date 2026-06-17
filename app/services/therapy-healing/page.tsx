import type { Metadata } from 'next';

import { TherapyHealingPage } from '@/src/features/public/services/TherapyHealingPage';

export const metadata: Metadata = {
  title: 'Therapy & Healing | SheHealy',
  description:
    'Professional, empathetic therapies for emotional recovery. Explore evidence-based techniques like CBT, ACT, and DBT, as well as specialized support for trauma, grief, anger, and recovery.',
};

export default function TherapyHealingRoute() {
  return <TherapyHealingPage />;
}
