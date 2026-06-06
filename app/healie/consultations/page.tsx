import HealieConsultationsIndexPage from '@/src/features/healie/components/PatientConsultationsIndexPage';
import { getPatientConsultationsIndexData } from '@/src/features/healie/lib/healiePortal';
import { requirePatientPageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function HealieConsultationsRoute() {
  const { user } = await requirePatientPageSession('/healie/consultations');
  const consultations = await getPatientConsultationsIndexData({
    userId: user.id,
    limit: 12,
  });

  return <HealieConsultationsIndexPage initialConsultations={consultations} />;
}
