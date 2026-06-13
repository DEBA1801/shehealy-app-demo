import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerEarningsPage from '@/src/features/healer/components/HealerEarningsPage';
import {
  getHealerBankAccount,
  getHealerEarningsData,
} from '@/src/features/healer/lib/healerPayments';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerEarningsRoute() {
  const { user } = await requireHealerPageSession('/healer/earnings');
  const [initialEarnings, initialBankAccount] = await Promise.all([
    getHealerEarningsData({ healerUserId: user.id, range: '7d' }),
    getHealerBankAccount(user.id),
  ]);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerEarningsPage
        initialEarnings={initialEarnings}
        initialBankAccount={initialBankAccount}
      />
    </>
  );
}
