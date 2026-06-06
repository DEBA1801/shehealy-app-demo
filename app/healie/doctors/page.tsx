import DoctorListingPage from '@/src/features/healie/components/DoctorListingPage';
import { requirePatientConsultationProfile } from '@/src/features/healie/lib/healieServerSession';

export const dynamic = 'force-dynamic';

export default async function PatientDoctorsRoute() {
  await requirePatientConsultationProfile('/healie/doctors');

  return <DoctorListingPage />;
}
