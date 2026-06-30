import PortalHealerProfilePage from '@/src/features/healie/components/PortalHealerProfilePage';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export const dynamic = 'force-dynamic';

type HealerProfileRouteProps = {
  params: Promise<{
    healerId: string;
  }>;
  searchParams?: Promise<{
    slot?: string;
    book?: string;
  }>;
};

export default async function HealerProfileRoute({
  params,
  searchParams,
}: HealerProfileRouteProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  await requireHealiePageSession(`/healie/healers/${resolvedParams.healerId}`);

  return (
    <>
      <ScrollToTopOnMount />
      <PortalHealerProfilePage
        healerId={resolvedParams.healerId}
        initialSelectedSlotId={resolvedSearchParams?.slot}
        autoOpenBooking={resolvedSearchParams?.book === '1'}
      />
    </>
  );
}


