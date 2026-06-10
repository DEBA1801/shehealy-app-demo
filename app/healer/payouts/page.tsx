import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerPayoutsPage from '@/src/features/healer/components/HealerPayoutsPage';
import {
  HEALER_PAYOUTS_PAGE_SIZE,
  listHealerPayouts,
} from '@/src/features/healer/lib/healerPayments';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerPayoutsRoute() {
  const { user } = await requireHealerPageSession('/healer/payouts');
  const initialPayouts = await listHealerPayouts({
    healerUserId: user.id,
    status: 'all',
    page: 1,
    limit: HEALER_PAYOUTS_PAGE_SIZE,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <HealerPayoutsPage
        initialPayouts={initialPayouts}
        initialSelectedPayout={null}
      />
    </>
  );
}
