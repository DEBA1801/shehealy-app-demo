import type { Metadata } from 'next';

import { EivaPage } from '@/src/features/public/eiva/EivaPage';

export const metadata: Metadata = {
  title: 'Eiva — A Gentle Companion Concept for Everyday Emotional Support | SheHealy',
  description:
    'Meet Eiva, a SheHealy concept exploring whether a gentle emotional-support companion could help people feel more supported, more grounded, and less alone.',
};

export default function EivaRoutePage() {
  return <EivaPage />;
}
