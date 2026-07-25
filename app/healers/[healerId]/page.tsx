import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import HealerProfilePage from '@/src/features/healie/components/HealerProfilePage';
import { PublicSiteHeader, MinimalFooter } from '@/src/features/public/homepage';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import { getHealerById } from '@/src/shared/lib/healers';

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

export async function generateMetadata({
  params,
}: HealerProfileRouteProps): Promise<Metadata> {
  const resolvedParams = await params;
  const healer = await getHealerById(resolvedParams.healerId);
  if (!healer) {
    return {
      title: 'Healer Profile | SheHealy',
    };
  }
  return {
    title: `${healer.name} | SheHealy`,
    description: `${healer.name} - ${healer.title} in ${healer.city}. Expertise in ${healer.expertise}.`,
  };
}

export default async function PublicHealerProfileRoute({
  params,
  searchParams,
}: HealerProfileRouteProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  const healer = await getHealerById(resolvedParams.healerId);
  if (!healer) {
    notFound();
  }

  if (resolvedParams.healerId !== healer.slug) {
    const query = resolvedSearchParams ? new URLSearchParams(resolvedSearchParams as any).toString() : '';
    const queryString = query ? `?${query}` : '';
    permanentRedirect(`/healers/${healer.slug}${queryString}`);
  }

  return (
    <div className="relative min-h-screen flex flex-col justify-between selection:bg-[#7c5dfa]/10 selection:text-[#7c5dfa] overflow-hidden">
      {/* Background gradient matching shehealy website standards */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,241,246,0.95),transparent_24%),radial-gradient(circle_at_82%_16%,rgba(223,204,255,0.68),transparent_18%),linear-gradient(180deg,#fffdfd_0%,#fbf4fb_46%,#f2e8f7_100%)] -z-10" />
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.26)_40%,rgba(255,255,255,0)_100%)] opacity-70 -z-10" />

      <div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <PublicSiteHeader currentPath={`/healers/${resolvedParams.healerId}`} />
        </div>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <ScrollToTopOnMount />
          <HealerProfilePage
            healerId={resolvedParams.healerId}
            initialSelectedSlotId={resolvedSearchParams?.slot}
            autoOpenBooking={resolvedSearchParams?.book === '1'}
            isPortal={false}
          />
        </main>
      </div>
      <MinimalFooter />
    </div>
  );
}
