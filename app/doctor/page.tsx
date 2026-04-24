import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPortalPage, {
  type DoctorMeResponse,
} from '@/src/features/doctor/components/DoctorPortalPage';
import { getDoctorDashboardData } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorRoute() {
  const { user, profile } = await requireDoctorPageSession('/doctor');
  const dashboard = await getDoctorDashboardData(user.id);
  const initialDoctor = {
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
      license_number: profile.license_number,
      years_experience: profile.years_experience,
      bio: profile.bio,
      languages: profile.languages,
      consultation_modes: profile.consultation_modes,
      verification_status: profile.verification_status,
      is_accepting_patients: profile.is_accepting_patients,
      fee_amount: profile.fee_amount,
      fee_currency: profile.fee_currency,
      specializations: [],
    },
    available_specializations: [],
  } satisfies Extract<DoctorMeResponse, { authenticated: true }>;

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorPortalPage
        initialDoctor={initialDoctor}
        initialDashboard={dashboard}
      />
    </>
  );
}
