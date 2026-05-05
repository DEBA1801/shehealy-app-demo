import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorEarningsPage from '@/src/features/doctor/components/DoctorEarningsPage';
import {
  getDoctorBankAccount,
  getDoctorEarningsData,
} from '@/src/features/doctor/lib/doctorPayments';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorEarningsRoute() {
  const { user } = await requireDoctorPageSession('/doctor/earnings');
  const [initialEarnings, initialBankAccount] = await Promise.all([
    getDoctorEarningsData({ doctorUserId: user.id, range: '7d' }),
    getDoctorBankAccount(user.id),
  ]);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorEarningsPage
        initialEarnings={initialEarnings}
        initialBankAccount={initialBankAccount}
      />
    </>
  );
}
