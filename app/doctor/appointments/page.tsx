import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorAppointmentsPage from '@/src/features/doctor/components/DoctorAppointmentsPage';
import { getDoctorAppointmentsIndex } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorAppointmentsRoute() {
  const { user } = await requireDoctorPageSession('/doctor/appointments');
  const appointmentsData = await getDoctorAppointmentsIndex(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorAppointmentsPage initialAppointmentsData={appointmentsData} />
    </>
  );
}
