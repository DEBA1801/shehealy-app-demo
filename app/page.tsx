import {
  HeroSection,
  HomeSessionGate,
  WhatSheHealyDoesSection,
  EivaShowcaseSection,
  HowItWorksSection,
  ApproachSection,
  TestimonialsSection,
  ExpertCareSection,
  LogoCloudSection,
  FAQSection,
  ProverbSection,
  MinimalFooter,
} from "@/src/features/public/homepage";
import { listHealers } from "@/src/shared/lib/healers";

const HOMEPAGE_EXPERT_HEALER_LIMIT = 8;

export default async function HomePage() {
  const healers = await listHealers({ limit: HOMEPAGE_EXPERT_HEALER_LIMIT });

  return (
    <HomeSessionGate>
      <main className="overflow-x-hidden">
        <div className="relative overflow-hidden">
          {/* Shared background for Hero and Second Section */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,241,246,0.95),transparent_24%),radial-gradient(circle_at_82%_16%,rgba(223,204,255,0.68),transparent_18%),linear-gradient(180deg,#fffdfd_0%,#fbf4fb_46%,#f2e8f7_100%)] -z-10" />
          <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.26)_40%,rgba(255,255,255,0)_100%)] opacity-70 -z-10" />

          <HeroSection />
        </div>
        <WhatSheHealyDoesSection />
        <EivaShowcaseSection />
        <HowItWorksSection />
        <ApproachSection />
        <TestimonialsSection />
        <ExpertCareSection healers={healers} />
        <LogoCloudSection />
        <FAQSection />
        <ProverbSection />
        <MinimalFooter />
      </main>
    </HomeSessionGate>
  );
}
