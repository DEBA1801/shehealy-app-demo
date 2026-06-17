import type { Metadata } from 'next';

import { WellnessProgramsPage } from '@/src/features/public/services/WellnessProgramsPage';

export const metadata: Metadata = {
  title: 'Wellness Programs & Preventive Care | SheHealy',
  description:
    'Comprehensive physical, mental, and organizational wellness programs. Explore individual goal roadmaps, online and in-person counseling, group sessions, corporate workplace wellness programs, and preventive mind-body health care.',
};

export default function WellnessProgramsRoute() {
  return <WellnessProgramsPage />;
}
