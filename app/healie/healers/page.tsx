import HealerListingPage from '@/src/features/healie/components/HealerListingPage';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';

export const dynamic = 'force-dynamic';

export default async function HealieHealersRoute() {
  await requireHealiePageSession('/healie/healers');
  return <HealerListingPage isPortal={true} />;
}


