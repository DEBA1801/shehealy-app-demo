import { notFound, permanentRedirect } from 'next/navigation';

import HealerBookingPage from '@/src/features/healie/components/HealerBookingPage';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import { getHealerById } from '@/src/shared/lib/healers';

export const dynamic = 'force-dynamic';

type HealerBookingRouteProps = {
  params: Promise<{
    healerId: string;
  }>;
  searchParams?: Promise<{
    slot?: string;
  }>;
};

export default async function HealerBookingRoute({
  params,
  searchParams,
}: HealerBookingRouteProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  const healer = await getHealerById(resolvedParams.healerId);

  if (!healer) {
    notFound();
  }

  if (resolvedParams.healerId !== healer.slug) {
    const query = resolvedSearchParams ? new URLSearchParams(resolvedSearchParams as any).toString() : '';
    const queryString = query ? `?${query}` : '';
    permanentRedirect(`/healie/healers/${healer.slug}/book${queryString}`);
  }

  await requireHealiePageSession(`/healie/healers/${resolvedParams.healerId}/book`);

  return (
    <>
      <ScrollToTopOnMount />
      <div className="max-w-3xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <HealerBookingPage
          healer={healer}
          initialSelectedSlotId={resolvedSearchParams?.slot}
          isPortal={true}
        />
      </div>
    </>
  );
}
