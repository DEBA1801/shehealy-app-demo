import ConsultationVideoPage from '@/src/shared/components/video/ConsultationVideoPage';
import { requirePatientPageSession } from '@/src/features/healie/lib/healieServerSession';
import { getAppointmentById } from '@/src/shared/lib/appointments';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

type PatientConsultationVideoRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function PatientConsultationVideoRoute({
  params,
}: PatientConsultationVideoRouteProps) {
  const resolvedParams = await params;
  const appointmentId = resolvedParams.appointmentId.trim();
  const nextPath = `/healie/consultations/${appointmentId}/video`;
  const { user } = await requirePatientPageSession(nextPath);
  const consultation = await getAppointmentById({
    userId: user.id,
    appointmentId,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <ConsultationVideoPage
        role="patient"
        appointmentId={appointmentId}
        access={consultation.video_access}
        counterpartLabel="Doctor"
        counterpartName={consultation.doctor.name}
        startsAt={consultation.appointment.starts_at}
        status={consultation.appointment.status}
        mode={consultation.appointment.consultation_mode}
        backHref={`/healie/consultations/${appointmentId}`}
        tokenEndpoint={`/api/healie/appointments/${appointmentId}/video/token`}
      />
    </>
  );
}
