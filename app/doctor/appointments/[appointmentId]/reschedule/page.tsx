import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorAppointmentReschedulePage from '@/src/features/doctor/components/DoctorAppointmentReschedulePage';

type DoctorAppointmentRescheduleRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function DoctorAppointmentRescheduleRoute(
  props: DoctorAppointmentRescheduleRouteProps
) {
  const { appointmentId } = await props.params;

  return (
    <RequireAuthenticatedSession
      nextPath={`/doctor/appointments/${appointmentId}/reschedule`}
      authType="doctor"
    >
      <ScrollToTopOnMount />
      <DoctorAppointmentReschedulePage appointmentId={appointmentId} />
    </RequireAuthenticatedSession>
  );
}
