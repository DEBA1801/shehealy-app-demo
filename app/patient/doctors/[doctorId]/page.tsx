import DoctorProfilePage from '@/src/features/patient/components/DoctorProfilePage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export const dynamic = 'force-dynamic';

type DoctorProfileRouteProps = {
  params: Promise<{
    doctorId: string;
  }>;
  searchParams?: Promise<{
    slot?: string;
  }>;
};

export default async function DoctorProfileRoute({
  params,
  searchParams,
}: DoctorProfileRouteProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return (
    <RequireAuthenticatedSession
      nextPath={
        resolvedSearchParams?.slot
          ? `/patient/doctors/${resolvedParams.doctorId}?slot=${encodeURIComponent(
              resolvedSearchParams.slot
            )}`
          : `/patient/doctors/${resolvedParams.doctorId}`
      }
      authType="patient"
    >
      <ScrollToTopOnMount />
      <DoctorProfilePage
        doctorId={resolvedParams.doctorId}
        initialSelectedSlotId={resolvedSearchParams?.slot}
      />
    </RequireAuthenticatedSession>
  );
}
