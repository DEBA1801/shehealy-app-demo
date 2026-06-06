import {
  EmotionalHookSection,
  FinalCtaSection,
  HeroSection,
  HomeSessionGate,
  HowItWorksSection,
  HumanConnectionSection,
  MinimalFooter,
  RelatabilitySection,
  EivaShowcaseSection,
  TrustSection,
  WhatSheHealyDoesSection,
} from "@/src/features/public/homepage";

export default function HomePage() {
  return (
    <HomeSessionGate>
      <main className="overflow-x-hidden">
        <HeroSection />
        <EmotionalHookSection />
        <WhatSheHealyDoesSection />
        <HowItWorksSection />
        <EivaShowcaseSection />
        <TrustSection />
        <RelatabilitySection />
        <HumanConnectionSection />
        <FinalCtaSection />
        <MinimalFooter />
      </main>
    </HomeSessionGate>
  );
}
