import DoctorListingPage from '@/src/features/patient/components/DoctorListingPage';
import { requirePatientConsultationProfile } from '@/src/features/patient/lib/patientServerSession';

export const dynamic = 'force-dynamic';

export default async function PatientDoctorsRoute() {
  await requirePatientConsultationProfile('/patient/doctors');

  return <DoctorListingPage />;
}
