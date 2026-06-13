import HealieConsultationsIndexPage from '@/src/features/healie/components/HealieConsultationsIndexPage';
import { getHealieConsultationsIndexData } from '@/src/features/healie/lib/healiePortal';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function HealieConsultationsRoute() {
  const { user } = await requireHealiePageSession('/healie/consultations');
  const consultations = await getHealieConsultationsIndexData({
    userId: user.id,
    limit: 12,
  });

  return <HealieConsultationsIndexPage initialConsultations={consultations} />;
}
