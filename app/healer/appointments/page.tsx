import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerAppointmentsPage from '@/src/features/healer/components/HealerAppointmentsPage';
import { getHealerAppointmentsIndex } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerAppointmentsRoute() {
  const { user } = await requireHealerPageSession('/healer/appointments');
  const appointmentsData = await getHealerAppointmentsIndex(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerAppointmentsPage initialAppointmentsData={appointmentsData} />
    </>
  );
}
