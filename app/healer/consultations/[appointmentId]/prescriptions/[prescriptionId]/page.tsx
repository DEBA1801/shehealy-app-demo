import HealerPrescriptionHistoryPage from "@/src/features/healer/components/HealerPrescriptionHistoryPage";
import RequireAuthenticatedSession from "@/src/shared/components/RequireAuthenticatedSession";
import ScrollToTopOnMount from "@/src/shared/components/ScrollToTopOnMount";

type HealerPrescriptionHistoryRouteProps = {
  params: Promise<{
    appointmentId: string;
    prescriptionId: string;
  }>;
};

export default async function HealerPrescriptionHistoryRoute(
  props: HealerPrescriptionHistoryRouteProps,
) {
  const params = await props.params;
  const nextPath = `/healer/consultations/${params.appointmentId}/prescriptions/${params.prescriptionId}`;

  return (
    <RequireAuthenticatedSession nextPath={nextPath} authType="healer">
      <ScrollToTopOnMount />
      <HealerPrescriptionHistoryPage
        appointmentId={params.appointmentId}
        prescriptionId={params.prescriptionId}
      />
    </RequireAuthenticatedSession>
  );
}
