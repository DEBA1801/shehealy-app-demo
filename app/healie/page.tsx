import HealiePortalPage from '@/src/features/healie/components/HealiePortalPage';
import { getHealieDashboardData } from '@/src/features/healie/lib/healiePortal';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export default async function HealieRoute() {
  const { user, fullName } = await requireHealiePageSession('/healie');
  const dashboard = await getHealieDashboardData({
    userId: user.id,
    email: user.email ?? null,
    fullName,
    profileComplete: true,
    options: { normalizeStatuses: false },
  });

  return (
    <>
      <ScrollToTopOnMount />
      <HealiePortalPage initialDashboard={dashboard} />
    </>
  );
}
