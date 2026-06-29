'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { HealerRecord } from '@/src/shared/lib/healers';
import styles from './HealerProfilePage.module.css';

type BookAppointmentButtonProps = {
  healer: HealerRecord;
  isPortal?: boolean;
  initialSelectedSlotId?: string;
  autoOpenBooking?: boolean;
};

export default function BookAppointmentButton({
  healer,
  isPortal = true,
  initialSelectedSlotId,
  autoOpenBooking = false,
}: BookAppointmentButtonProps) {
  const router = useRouter();
  const slotParam = initialSelectedSlotId ? `?slot=${initialSelectedSlotId}` : '';
  const bookUrl = isPortal
    ? `/healie/healers/${healer.id}/book${slotParam}`
    : `/healers/${healer.id}/book${slotParam}`;

  useEffect(() => {
    if (autoOpenBooking) {
      router.push(bookUrl);
    }
  }, [autoOpenBooking, router, bookUrl]);

  return (
    <Link href={bookUrl} className={styles.bookCta}>
      Book Appointment
    </Link>
  );
}
