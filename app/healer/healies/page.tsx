import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerHealiesPage from '@/src/features/healer/components/HealerHealiesPage';
import { listAssignedHealies } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerHealiesRoute() {
  const { user } = await requireHealerPageSession('/healer/healies');
  const patients = await listAssignedHealies(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerHealiesPage initialHealies={patients} />
    </>
  );
}
