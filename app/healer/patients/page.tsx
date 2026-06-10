import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerPatientsPage from '@/src/features/healer/components/HealerPatientsPage';
import { listAssignedPatients } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerPatientsRoute() {
  const { user } = await requireHealerPageSession('/healer/patients');
  const patients = await listAssignedPatients(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerPatientsPage initialPatients={patients} />
    </>
  );
}
