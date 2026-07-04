import type { Metadata } from 'next';

import HealerListingPage from '@/src/features/healie/components/HealerListingPage';
import { PublicSiteHeader, MinimalFooter } from '@/src/features/public/homepage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Talk to a Healer | SheHealy',
  description:
    'Find and connect with qualified healers specializing in anxiety, stress, emotional support, and mental wellbeing.',
};

export default async function PublicHealersRoute() {
  return (
    <div className="relative min-h-screen flex flex-col justify-between selection:bg-[#7c5dfa]/10 selection:text-[#7c5dfa] overflow-hidden">
      {/* Background gradient matching shehealy website standards */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,241,246,0.95),transparent_24%),radial-gradient(circle_at_82%_16%,rgba(223,204,255,0.68),transparent_18%),linear-gradient(180deg,#fffdfd_0%,#fbf4fb_46%,#f2e8f7_100%)] -z-10" />
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.26)_40%,rgba(255,255,255,0)_100%)] opacity-70 -z-10" />

      <div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <PublicSiteHeader currentPath="/healers" />
        </div>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-0 pb-12">
          <HealerListingPage isPortal={false} />
        </main>
      </div>
      <MinimalFooter />
    </div>
  );
}
