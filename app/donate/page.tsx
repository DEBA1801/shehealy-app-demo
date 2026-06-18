import type { Metadata } from 'next';

import { DonatePage } from '@/src/features/public/donate/DonatePage';

export const metadata: Metadata = {
  title: 'Support Our Mission - SheHealy',
  description:
    'Join our mission to reach and support more women with compassionate, safe, and judgment-free healthcare. Any contribution helps make care accessible.',
};

export default function DonateRoute() {
  return <DonatePage />;
}
