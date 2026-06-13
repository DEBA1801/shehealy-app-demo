import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerBankDetailsPage from '@/src/features/healer/components/HealerBankDetailsPage';
import { listHealerBankAccounts } from '@/src/features/healer/lib/healerPayments';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerBankDetailsRoute() {
  const { user } = await requireHealerPageSession('/healer/bank-details');
  const initialBankAccounts = await listHealerBankAccounts(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerBankDetailsPage initialBankAccounts={initialBankAccounts} />
    </>
  );
}
