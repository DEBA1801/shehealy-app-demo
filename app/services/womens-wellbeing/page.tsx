import type { Metadata } from 'next';

import { WomensWellbeingPage } from '@/src/features/public/services/WomensWellbeingPage';

export const metadata: Metadata = {
  title: "Women's Well-being & Personal Growth | SheHealy",
  description:
    "Empathetic, specialized support for women's mental health, teen and student coaching, postpartum care, caregiver relief, and happiness coaching. Nurture your personal growth and build self-confidence.",
};

export default function WomensWellbeingRoute() {
  return <WomensWellbeingPage />;
}
