import HealerProfilePage from '@/src/features/healie/components/HealerProfilePage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export const dynamic = 'force-dynamic';

type HealerProfileRouteProps = {
  params: Promise<{
    healerId: string;
  }>;
  searchParams?: Promise<{
    slot?: string;
  }>;
};

export default async function HealerProfileRoute({
  params,
  searchParams,
}: HealerProfileRouteProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return (
    <RequireAuthenticatedSession
      nextPath={
        resolvedSearchParams?.slot
          ? `/healie/healers/${resolvedParams.healerId}?slot=${encodeURIComponent(
              resolvedSearchParams.slot
            )}`
          : `/healie/healers/${resolvedParams.healerId}`
      }
      authType="healie"
    >
      <ScrollToTopOnMount />
      <HealerProfilePage
        healerId={resolvedParams.healerId}
        initialSelectedSlotId={resolvedSearchParams?.slot}
      />
    </RequireAuthenticatedSession>
  );
}
