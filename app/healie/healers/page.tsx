import HealerListingPage from '@/src/features/healie/components/HealerListingPage';
import { requireHealieConsultationProfile } from '@/src/features/healie/lib/healieServerSession';

export const dynamic = 'force-dynamic';

export default async function HealieHealersRoute() {
  await requireHealieConsultationProfile('/healie/healers');

  return <HealerListingPage />;
}
