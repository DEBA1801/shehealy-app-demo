import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorAvailabilityPage from '@/src/features/doctor/components/DoctorAvailabilityPage';
import { getDoctorAvailabilityPageData } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorAvailabilityRoute() {
  const { user } = await requireDoctorPageSession('/doctor/availability');
  const availability = await getDoctorAvailabilityPageData(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorAvailabilityPage initialAvailability={availability} />
    </>
  );
}
