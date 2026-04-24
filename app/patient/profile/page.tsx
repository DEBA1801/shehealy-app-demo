import { Suspense } from 'react';

import PatientProfilePage from '@/src/features/patient/components/PatientProfilePage';
import { createPatientProfilePhotoSignedUrl } from '@/src/features/patient/lib/patientPhotos';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';
import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export const dynamic = 'force-dynamic';

type PatientProfileRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function PatientProfileRouteContent({ searchParams }: PatientProfileRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const currentPath = resolvedSearchParams?.next
    ? `/patient/profile?next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '/patient/profile';
  const { user, profile, fullName, consultationProfileComplete } =
    await requirePatientPageSession(currentPath);
  const photoUrl = await createPatientProfilePhotoSignedUrl(profile.photo_path);

  return (
    <PatientProfilePage
      nextPath={resolvedSearchParams?.next}
      initialPatientMe={{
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

export default function PatientProfileRoute(props: PatientProfileRouteProps) {
  return (
    <Suspense
      fallback={
        <PortalScreenLoadingState
          eyebrow="Patient Profile"
          title="Preparing your consultation profile"
          body="Loading the details we need before doctor consultations can continue."
        />
      }
    >
      <PatientProfileRouteContent {...props} />
    </Suspense>
  );
}
