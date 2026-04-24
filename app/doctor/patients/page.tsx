import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPatientsPage from '@/src/features/doctor/components/DoctorPatientsPage';
import { listAssignedPatients } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorPatientsRoute() {
  const { user } = await requireDoctorPageSession('/doctor/patients');
  const patients = await listAssignedPatients(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorPatientsPage initialPatients={patients} />
    </>
  );
}
