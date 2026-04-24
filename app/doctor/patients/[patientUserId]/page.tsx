import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPatientProfilePage from '@/src/features/doctor/components/DoctorPatientProfilePage';
import { getDoctorPatientProfileDetail } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

type DoctorPatientProfileRouteProps = {
  params: Promise<{
    patientUserId: string;
  }>;
};

export default async function DoctorPatientProfileRoute({
  params,
}: DoctorPatientProfileRouteProps) {
  const resolvedParams = await params;
  const nextPath = `/doctor/patients/${resolvedParams.patientUserId}`;
  const { user } = await requireDoctorPageSession(nextPath);
  const initialDetail = await getDoctorPatientProfileDetail({
    doctorUserId: user.id,
    patientUserId: resolvedParams.patientUserId,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorPatientProfilePage
        patientUserId={resolvedParams.patientUserId}
        initialDetail={initialDetail}
      />
    </>
  );
}
