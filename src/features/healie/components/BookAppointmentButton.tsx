'use client';

import { useState, useEffect } from 'react';
import type { HealerRecord } from '@/src/shared/lib/healers';
import HealerBookingModal from './HealerBookingModal';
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
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (autoOpenBooking) {
      setIsOpen(true);
    }
  }, [autoOpenBooking]);

  return (
    <>
      <button onClick={() => setIsOpen(true)} className={styles.bookCta} type="button">
        Book Appointment
      </button>

      {isOpen && (
        <HealerBookingModal
          healer={healer}
          initialSelectedSlotId={initialSelectedSlotId}
          onClose={() => setIsOpen(false)}
          isPortal={isPortal}
        />
      )}
    </>
  );
}
