import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerPortalPage, {
  type HealerMeResponse,
} from '@/src/features/healer/components/HealerPortalPage';
import { getHealerDashboardData } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerRoute() {
  const { user, profile } = await requireHealerPageSession('/healer');
  const dashboard = await getHealerDashboardData(user.id);
  const initialHealer = {
    authenticated: true,
    user: {
      id: user.id,
      email: user.email ?? null,
      full_name:
        typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name
          : null,
    },
    profile_complete: true,
    profile: {
      slug: profile.slug,
      photo_path: profile.photo_path ?? null,
      photo_url: null,
      salutation: profile.salutation,
      license_number: profile.license_number,
      years_experience: profile.years_experience,
      bio: profile.bio,
      languages: profile.languages,
      consultation_modes: profile.consultation_modes,
      verification_status: profile.verification_status,
      is_accepting_healies: profile.is_accepting_healies,
      fee_amount: profile.fee_amount,
      fee_currency: profile.fee_currency,
      specializations: [],
    },
    available_specializations: [],
  } satisfies Extract<HealerMeResponse, { authenticated: true }>;

  return (
    <>
      <ScrollToTopOnMount />
      <HealerPortalPage
        initialHealer={initialHealer}
        initialDashboard={dashboard}
      />
    </>
  );
}
