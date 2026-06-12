import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerHealieProfilePage from '@/src/features/healer/components/HealerHealieProfilePage';
import { getHealerHealieProfileDetail } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

type HealerHealieProfileRouteProps = {
  params: Promise<{
    healieUserId: string;
  }>;
};

export default async function HealerHealieProfileRoute({
  params,
}: HealerHealieProfileRouteProps) {
  const resolvedParams = await params;
  const nextPath = `/healer/healies/${resolvedParams.healieUserId}`;
  const { user } = await requireHealerPageSession(nextPath);
  const initialDetail = await getHealerHealieProfileDetail({
    healerUserId: user.id,
    healieUserId: resolvedParams.healieUserId,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <HealerHealieProfilePage
        healieUserId={resolvedParams.healieUserId}
        initialDetail={initialDetail}
      />
    </>
  );
}
