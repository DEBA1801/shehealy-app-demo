import DoctorConsultationDetailPage from '@/src/components/DoctorConsultationDetailPage';

type DoctorConsultationRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function DoctorConsultationRoute({
  params,
}: DoctorConsultationRouteProps) {
  const resolvedParams = await params;

  return <DoctorConsultationDetailPage appointmentId={resolvedParams.appointmentId} />;
}
