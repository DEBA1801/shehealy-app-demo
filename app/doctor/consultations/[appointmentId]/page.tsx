import DoctorConsultationDetailPage from '@/src/features/doctor/components/DoctorConsultationDetailPage';
import { getDoctorConsultationDetail } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

type DoctorConsultationRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function DoctorConsultationRoute({
  params,
}: DoctorConsultationRouteProps) {
  const resolvedParams = await params;
  const nextPath = `/doctor/consultations/${resolvedParams.appointmentId}`;
  const { user } = await requireDoctorPageSession(nextPath);
  const initialDetail = await getDoctorConsultationDetail({
    doctorUserId: user.id,
    appointmentId: resolvedParams.appointmentId,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorConsultationDetailPage
        appointmentId={resolvedParams.appointmentId}
        initialDetail={initialDetail}
      />
    </>
  );
}
