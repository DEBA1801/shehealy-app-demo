import PatientPortalPage from '@/src/features/healie/components/PatientPortalPage';
import { getPatientDashboardData } from '@/src/features/healie/lib/healiePortal';
import { requirePatientPageSession } from '@/src/features/healie/lib/healieServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export default async function PatientRoute() {
  const { user, fullName } = await requirePatientPageSession('/healie');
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
