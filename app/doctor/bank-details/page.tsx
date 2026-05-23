import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorBankDetailsPage from '@/src/features/doctor/components/DoctorBankDetailsPage';
import { listDoctorBankAccounts } from '@/src/features/doctor/lib/doctorPayments';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorBankDetailsRoute() {
  const { user } = await requireDoctorPageSession('/doctor/bank-details');
  const initialBankAccounts = await listDoctorBankAccounts(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorBankDetailsPage initialBankAccounts={initialBankAccounts} />
    </>
  );
}
