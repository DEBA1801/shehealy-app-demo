import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerAvailabilityPage from '@/src/features/healer/components/HealerAvailabilityPage';
import { getHealerAvailabilityPageData } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerAvailabilityRoute() {
  const { user } = await requireHealerPageSession('/healer/availability');
  const availability = await getHealerAvailabilityPageData(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerAvailabilityPage initialAvailability={availability} />
    </>
  );
}
