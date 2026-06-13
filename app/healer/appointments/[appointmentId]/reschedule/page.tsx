import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerAppointmentReschedulePage from '@/src/features/healer/components/HealerAppointmentReschedulePage';

type HealerAppointmentRescheduleRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function HealerAppointmentRescheduleRoute(
  props: HealerAppointmentRescheduleRouteProps
) {
  const { appointmentId } = await props.params;

  return (
    <RequireAuthenticatedSession
      nextPath={`/healer/appointments/${appointmentId}/reschedule`}
      authType="healer"
    >
      <ScrollToTopOnMount />
      <HealerAppointmentReschedulePage appointmentId={appointmentId} />
    </RequireAuthenticatedSession>
  );
}
