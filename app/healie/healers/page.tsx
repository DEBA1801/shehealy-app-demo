import HealerListingPage from '@/src/features/healie/components/HealerListingPage';
import { requirePatientConsultationProfile } from '@/src/features/healie/lib/healieServerSession';

export const dynamic = 'force-dynamic';

export default async function HealieHealersRoute() {
  await requirePatientConsultationProfile('/healie/healers');

  return <HealerListingPage />;
}
