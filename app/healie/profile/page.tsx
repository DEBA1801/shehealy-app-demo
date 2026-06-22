import { Suspense } from 'react';

import HealieProfilePage from '@/src/features/healie/components/HealieProfilePage';
import { createHealieProfilePhotoSignedUrl } from '@/src/features/healie/lib/healiePhotos';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';
import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export const dynamic = 'force-dynamic';

type HealieProfileRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function HealieProfileRouteContent({ searchParams }: HealieProfileRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const currentPath = resolvedSearchParams?.next
    ? `/healie/profile?next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '/healie/profile';
  const { user, profile, fullName, consultationProfileComplete } =
    await requireHealiePageSession(currentPath);
  const photoUrl = await createHealieProfilePhotoSignedUrl(profile.photo_path);

  return (
    <HealieProfilePage
      nextPath={resolvedSearchParams?.next}
      initialHealieMe={{
        authenticated: true,
        user: {
          id: user.id,
          email: user.email ?? null,
          full_name: fullName,
        },
        profile_complete: true,
        consultation_profile_complete: consultationProfileComplete,
        profile: {
          consent_to_ai: profile.consent_to_ai,
          consent_to_data_processing: profile.consent_to_data_processing,
          consent_version: profile.consent_version,
          consent_accepted_at: profile.consent_accepted_at,
          photo_path: profile.photo_path,
          photo_url: photoUrl,
        },
        consultation_profile: {
          date_of_birth: profile.date_of_birth,
          gender: profile.gender,
          gender_self_describe: profile.gender_self_describe,
          phone_number: profile.phone_number,
        },
      }}
    />
  );
}

export default function HealieProfileRoute(props: HealieProfileRouteProps) {
  return (
    <Suspense
      fallback={
        <PortalScreenLoadingState
          eyebrow="Healie Profile"
          title="Preparing your consultation profile"
          body="Loading the details we need before healer consultations can continue."
        />
      }
    >
      <HealieProfileRouteContent {...props} />
    </Suspense>
  );
}
