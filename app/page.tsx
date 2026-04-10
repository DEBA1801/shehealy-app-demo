import {
  EmotionalHookSection,
  FinalCtaSection,
  HeroSection,
  HomeSessionGate,
  HowItWorksSection,
  HumanConnectionSection,
  MinimalFooter,
  RelatabilitySection,
  SaheliShowcaseSection,
  TrustSection,
  WhatSheHealyDoesSection,
} from '@/src/features/public/homepage';

export default function HomePage() {
  return (
    <HomeSessionGate>
      <main className="overflow-x-hidden">
        <HeroSection />
        <EmotionalHookSection />
        <WhatSheHealyDoesSection />
        <HowItWorksSection />
        <SaheliShowcaseSection />
        <TrustSection />
        <RelatabilitySection />
        <HumanConnectionSection />
        <FinalCtaSection />
        <MinimalFooter />
      </main>
    </HomeSessionGate>
  );
}
