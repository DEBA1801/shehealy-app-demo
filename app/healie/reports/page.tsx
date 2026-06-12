import HealieReportsIndexPage from '@/src/features/healie/components/HealieReportsIndexPage';
import { getHealieAssessmentHistory } from '@/src/features/healie/lib/healiePortal';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function HealieReportsRoute() {
  const { user } = await requireHealiePageSession('/healie/reports');
  const [completedReports, inProgressAssessments] = await Promise.all([
    getHealieAssessmentHistory({
      userId: user.id,
      limit: 6,
      filter: 'completed',
    }),
    getHealieAssessmentHistory({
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
