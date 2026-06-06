import HealieReportsIndexPage from '@/src/features/healie/components/PatientReportsIndexPage';
import { getPatientAssessmentHistory } from '@/src/features/healie/lib/healiePortal';
import { requirePatientPageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function HealieReportsRoute() {
  const { user } = await requirePatientPageSession('/healie/reports');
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
    <HealieReportsIndexPage
      initialCompletedReports={completedReports}
      initialInProgressAssessments={inProgressAssessments}
    />
  );
}
