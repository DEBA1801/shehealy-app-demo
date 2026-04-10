import DoctorPrescriptionHistoryPage from "@/src/features/doctor/components/DoctorPrescriptionHistoryPage";
import RequireAuthenticatedSession from "@/src/shared/components/RequireAuthenticatedSession";
import ScrollToTopOnMount from "@/src/shared/components/ScrollToTopOnMount";

type DoctorPrescriptionHistoryRouteProps = {
  params: Promise<{
    appointmentId: string;
    prescriptionId: string;
  }>;
};

export default async function DoctorPrescriptionHistoryRoute(
  props: DoctorPrescriptionHistoryRouteProps,
) {
  const params = await props.params;
  const nextPath = `/doctor/consultations/${params.appointmentId}/prescriptions/${params.prescriptionId}`;

  return (
    <RequireAuthenticatedSession nextPath={nextPath} authType="doctor">
      <ScrollToTopOnMount />
      <DoctorPrescriptionHistoryPage
        appointmentId={params.appointmentId}
        prescriptionId={params.prescriptionId}
      />
    </RequireAuthenticatedSession>
  );
}
