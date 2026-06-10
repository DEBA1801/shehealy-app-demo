import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerPatientProfilePage from '@/src/features/healer/components/HealerPatientProfilePage';
import { getHealerPatientProfileDetail } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

type HealerPatientProfileRouteProps = {
  params: Promise<{
    healieUserId: string;
  }>;
};

export default async function HealerPatientProfileRoute({
  params,
}: HealerPatientProfileRouteProps) {
  const resolvedParams = await params;
  const nextPath = `/healer/patients/${resolvedParams.healieUserId}`;
  const { user } = await requireHealerPageSession(nextPath);
  const initialDetail = await getHealerPatientProfileDetail({
    healerUserId: user.id,
    healieUserId: resolvedParams.healieUserId,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <HealerPatientProfilePage
        healieUserId={resolvedParams.healieUserId}
        initialDetail={initialDetail}
      />
    </>
  );
}
