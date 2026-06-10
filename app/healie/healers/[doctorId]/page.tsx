import HealerProfilePage from '@/src/features/healie/components/HealerProfilePage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export const dynamic = 'force-dynamic';

type HealerProfileRouteProps = {
  params: Promise<{
    doctorId: string;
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
          ? `/healie/healers/${resolvedParams.doctorId}?slot=${encodeURIComponent(
              resolvedSearchParams.slot
            )}`
          : `/healie/healers/${resolvedParams.doctorId}`
      }
      authType="healie"
    >
      <ScrollToTopOnMount />
      <HealerProfilePage
        doctorId={resolvedParams.doctorId}
        initialSelectedSlotId={resolvedSearchParams?.slot}
      />
    </RequireAuthenticatedSession>
  );
}
