import DoctorProfilePage from '@/src/components/DoctorProfilePage';

type DoctorProfileRouteProps = {
  params: Promise<{
    doctorId: string;
  }>;
};

export default async function DoctorProfileRoute({
  params,
}: DoctorProfileRouteProps) {
  const resolvedParams = await params;

  return <DoctorProfilePage doctorId={resolvedParams.doctorId} />;
}
