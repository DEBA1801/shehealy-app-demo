import PatientActivityPage from '@/src/features/patient/components/PatientActivityPage';
import { getPatientActivityFeed } from '@/src/features/patient/lib/patientPortal';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';

export default async function PatientActivityRoute() {
  const { user } = await requirePatientPageSession('/patient/activity');
  const initialActivity = await getPatientActivityFeed({
    userId: user.id,
    limit: 12,
    filter: 'all',
  });

  return <PatientActivityPage initialActivity={initialActivity} />;
}
