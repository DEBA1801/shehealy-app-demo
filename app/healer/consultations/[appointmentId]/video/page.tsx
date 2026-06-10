import HealerConsultationVideoPage from '@/src/shared/components/video/ConsultationVideoPage';
import { getHealerConsultationDetail } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

type HealerConsultationVideoRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function HealerConsultationVideoRoute({
  params,
}: HealerConsultationVideoRouteProps) {
  const resolvedParams = await params;
  const appointmentId = resolvedParams.appointmentId.trim();
  const nextPath = `/healer/consultations/${appointmentId}/video`;
  const { user } = await requireHealerPageSession(nextPath);
  const detail = await getHealerConsultationDetail({
    healerUserId: user.id,
    appointmentId,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <HealerConsultationVideoPage
        role="healer"
        appointmentId={appointmentId}
        access={detail.video_access}
        counterpartLabel="Patient"
        counterpartName={detail.appointment.healie_name}
        startsAt={detail.appointment.starts_at}
        status={detail.appointment.status}
        mode={detail.appointment.mode}
        backHref={`/healer/consultations/${appointmentId}`}
        tokenEndpoint={`/api/healer/appointments/${appointmentId}/video/token`}
        healerPrescriptionDetail={detail}
      />
    </>
  );
}
