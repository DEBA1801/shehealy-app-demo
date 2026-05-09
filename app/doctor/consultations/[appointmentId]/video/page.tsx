import DoctorConsultationVideoPage from '@/src/shared/components/video/ConsultationVideoPage';
import { getDoctorConsultationDetail } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

type DoctorConsultationVideoRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function DoctorConsultationVideoRoute({
  params,
}: DoctorConsultationVideoRouteProps) {
  const resolvedParams = await params;
  const appointmentId = resolvedParams.appointmentId.trim();
  const nextPath = `/doctor/consultations/${appointmentId}/video`;
  const { user } = await requireDoctorPageSession(nextPath);
  const detail = await getDoctorConsultationDetail({
    doctorUserId: user.id,
    appointmentId,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorConsultationVideoPage
        role="doctor"
        appointmentId={appointmentId}
        access={detail.video_access}
        counterpartLabel="Patient"
        counterpartName={detail.appointment.patient_name}
        startsAt={detail.appointment.starts_at}
        status={detail.appointment.status}
        mode={detail.appointment.mode}
        backHref={`/doctor/consultations/${appointmentId}`}
        tokenEndpoint={`/api/doctor/appointments/${appointmentId}/video/token`}
        doctorPrescriptionDetail={detail}
      />
    </>
  );
}
