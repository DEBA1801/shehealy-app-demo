import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPayoutsPage from '@/src/features/doctor/components/DoctorPayoutsPage';
import {
  DOCTOR_PAYOUTS_PAGE_SIZE,
  listDoctorPayouts,
} from '@/src/features/doctor/lib/doctorPayments';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorPayoutsRoute() {
  const { user } = await requireDoctorPageSession('/doctor/payouts');
  const initialPayouts = await listDoctorPayouts({
    doctorUserId: user.id,
    status: 'all',
    page: 1,
    limit: DOCTOR_PAYOUTS_PAGE_SIZE,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorPayoutsPage
        initialPayouts={initialPayouts}
        initialSelectedPayout={null}
      />
    </>
  );
}
