import type { Metadata } from 'next';

import { StressAnxietyPage } from '@/src/features/public/services/StressAnxietyPage';

export const metadata: Metadata = {
  title: 'Stress & Anxiety Care | SheHealy',
  description:
    'Empathetic, professional support for stress management, anxiety relief, burnout recovery, and mindfulness practice. Explore tools to cultivate emotional strength and sleep better.',
};

export default function StressAnxietyRoute() {
  return <StressAnxietyPage />;
}
