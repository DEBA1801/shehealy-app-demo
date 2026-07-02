import { redirect } from 'next/navigation';

type HealerPrescriptionRedirectRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function HealerPrescriptionRedirectRoute({
  params,
}: HealerPrescriptionRedirectRouteProps) {
  const { appointmentId } = await params;

  redirect(`/healer/consultations/${appointmentId}/video`);
}
