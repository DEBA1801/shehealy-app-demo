import PatientPortalPage from '@/src/features/patient/components/PatientPortalPage';
import { getPatientDashboardData } from '@/src/features/patient/lib/patientPortal';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export default async function PatientRoute() {
  const { user, fullName } = await requirePatientPageSession('/patient');
  const dashboard = await getPatientDashboardData({
    userId: user.id,
    email: user.email ?? null,
    fullName,
    profileComplete: true,
    options: { normalizeStatuses: false },
  });

  return (
    <>
      <ScrollToTopOnMount />
      <PatientPortalPage initialDashboard={dashboard} />
    </>
  );
}
