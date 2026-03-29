'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { AuthLoadingState } from '@/src/components/AppLoadingStates';
import { HeroSection } from '@/src/components/homepage/HeroSection';
import {
  EmotionalHookSection,
  FinalCtaSection,
  HowItWorksSection,
  HumanConnectionSection,
  MinimalFooter,
  RelatabilitySection,
  TrustSection,
  WhatSheHealyDoesSection,
} from '@/src/components/homepage/HomepageSections';
import { SaheliShowcaseSection } from '@/src/components/homepage/SaheliShowcaseSection';
import { resolveAuthenticatedDestination } from '@/src/lib/authRouting';
import { supabase } from '@/lib/supabase';

export default function HomePage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function gateSignedInUsers() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          if (active) {
            setCheckingSession(false);
          }
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: session.access_token,
          userRole: session.user.user_metadata?.role,
          typeHint: session.user.user_metadata?.role === 'doctor' ? 'doctor' : 'patient',
        });

        router.replace(destination);
      } catch {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    void gateSignedInUsers();

    return () => {
      active = false;
    };
  }, [router]);

  if (checkingSession) {
    return (
      <AuthLoadingState
        title="Checking your access"
        body="Routing signed-in users to the right SheHealy experience."
      />
    );
  }

  return (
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
  );
}
