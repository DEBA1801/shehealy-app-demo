import PatientConsultationsIndexPage from '@/src/features/patient/components/PatientConsultationsIndexPage';
import { getPatientConsultationsIndexData } from '@/src/features/patient/lib/patientPortal';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';

export default async function PatientConsultationsRoute() {
  const { user } = await requirePatientPageSession('/patient/consultations');
  const consultations = await getPatientConsultationsIndexData({
    userId: user.id,
    limit: 12,
  });

  return <PatientConsultationsIndexPage initialConsultations={consultations} />;
}
