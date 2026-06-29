'use client';

import type { HealerRecord } from '@/src/shared/lib/healers';
import HealerBookingModal from './HealerBookingModal';

type HealerBookingPageProps = {
  healer: HealerRecord;
  initialSelectedSlotId?: string;
  isPortal?: boolean;
};

export default function HealerBookingPage({
  healer,
  initialSelectedSlotId,
  isPortal = false,
}: HealerBookingPageProps) {
  return (
    <HealerBookingModal
      healer={healer}
      initialSelectedSlotId={initialSelectedSlotId}
      isFullPage={true}
      isPortal={isPortal}
    />
  );
}
