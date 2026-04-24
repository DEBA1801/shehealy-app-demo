import PatientReportsIndexPage from '@/src/features/patient/components/PatientReportsIndexPage';
import { getPatientAssessmentHistory } from '@/src/features/patient/lib/patientPortal';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';

export default async function PatientReportsRoute() {
  const { user } = await requirePatientPageSession('/patient/reports');
  const [completedReports, inProgressAssessments] = await Promise.all([
    getPatientAssessmentHistory({
      userId: user.id,
      limit: 6,
      filter: 'completed',
    }),
    getPatientAssessmentHistory({
      userId: user.id,
      limit: 6,
      filter: 'active',
    }),
  ]);

  return (
    <PatientReportsIndexPage
      initialCompletedReports={completedReports}
      initialInProgressAssessments={inProgressAssessments}
    />
  );
}
