import HealerConsultationDetailPage from '@/src/features/healer/components/HealerConsultationDetailPage';
import { getHealerConsultationDetail } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

type HealerConsultationRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function HealerConsultationRoute({
  params,
}: HealerConsultationRouteProps) {
  const resolvedParams = await params;
  const nextPath = `/healer/consultations/${resolvedParams.appointmentId}`;
  const { user } = await requireHealerPageSession(nextPath);
  const initialDetail = await getHealerConsultationDetail({
    healerUserId: user.id,
    appointmentId: resolvedParams.appointmentId,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <HealerConsultationDetailPage
        appointmentId={resolvedParams.appointmentId}
        initialDetail={initialDetail}
      />
    </>
  );
}
