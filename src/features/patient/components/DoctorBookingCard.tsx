'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import type { AppointmentRecord } from '@/src/shared/lib/appointments';
import type { DoctorRecord } from '@/src/shared/lib/doctors';
import styles from '@/src/features/patient/components/DoctorBookingCard.module.css';

type DoctorBookingCardProps = {
  doctor: DoctorRecord;
};

type AppointmentsApiResponse =
  | { appointments: AppointmentRecord[] }
  | { error: string };

type CreateAppointmentApiResponse =
  | { appointment: AppointmentRecord }
  | { error: string };

function formatModeLabel(mode: DoctorRecord['consultationModes'][number]): string {
  switch (mode) {
    case 'voice':
      return 'Voice';
    case 'video':
      return 'Video';
    case 'chat':
      return 'Chat';
    case 'in_person':
      return 'In person';
    default:
      return mode;
  }
}

export default function DoctorBookingCard({
  doctor,
}: DoctorBookingCardProps) {
  const router = useRouter();
  const [selectedSlotId, setSelectedSlotId] = useState(doctor.slots[0]?.id ?? '');
  const [bookingNotes, setBookingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);

  useEffect(() => {
    let active = true;

    async function loadAppointments() {
      setLoadingAppointments(true);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          if (active) {
            setAppointments([]);
          }
          return;
        }

        const response = await fetch('/api/patient/appointments', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const data = (await response.json()) as AppointmentsApiResponse;

        if (!active) {
          return;
        }

        if (!response.ok || 'error' in data) {
          throw new Error(
            'error' in data ? data.error : 'Failed to load your appointments.'
          );
        }

        setAppointments(data.appointments);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading existing appointments.'
        );
      } finally {
        if (active) {
          setLoadingAppointments(false);
        }
      }
    }

    void loadAppointments();

    return () => {
      active = false;
    };
  }, []);

  const bookedSlotIds = useMemo(
    () =>
      new Set(
        appointments
          .filter(
            (appointment) =>
              appointment.doctor_user_id === doctor.userId &&
              (appointment.status === 'requested' || appointment.status === 'confirmed')
          )
          .map((appointment) => {
            const matchingSlot = doctor.slots.find(
              (slot) => slot.id === appointment.slot_id
            );

            return matchingSlot?.id ?? '';
          })
          .filter(Boolean)
      ),
    [appointments, doctor.id, doctor.slots]
  );

  const selectedSlot = doctor.slots.find((slot) => slot.id === selectedSlotId) ?? null;

  async function handleBook() {
    setError(null);
    setSuccessMessage(null);

    if (!selectedSlotId) {
      setError('Please choose a slot to continue.');
      return;
    }

    setSubmitting(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.push(
          `/auth?next=${encodeURIComponent(`/patient/doctors/${doctor.id}`)}`
        );
        return;
      }

      const response = await fetch('/api/patient/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          doctor_user_id: doctor.userId,
          slot_id: selectedSlotId,
          booking_notes: bookingNotes.trim(),
        }),
      });

      const data = (await response.json()) as CreateAppointmentApiResponse;

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to create your appointment.'
        );
      }

      setAppointments((current) => [...current, data.appointment]);
      setSuccessMessage(
        `Booked ${doctor.name} for ${selectedSlot?.label ?? 'your selected slot'}.`
      );
      setBookingNotes('');
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while booking your appointment.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className={styles.card}>
      <p className={styles.kicker}>Slot Selection</p>
      <h2 className={styles.title}>Choose a consultation slot</h2>
      <p className={styles.body}>
        Select the time that feels right, then confirm the booking to add it to
        your patient portal.
      </p>

      <div className={styles.slotStack}>
        {doctor.slots.map((slot) => {
          const isBooked = bookedSlotIds.has(slot.id);

          return (
            <label
              key={slot.id}
              className={`${styles.slotCard} ${selectedSlotId === slot.id ? styles.slotCardActive : ''} ${
                isBooked ? styles.slotCardBooked : ''
              }`.trim()}
            >
              <input
                className={styles.slotInput}
                type="radio"
                name="doctor-slot"
                value={slot.id}
                checked={selectedSlotId === slot.id}
                onChange={() => setSelectedSlotId(slot.id)}
                disabled={isBooked || submitting}
              />
                  <div>
                    <p className={styles.slotLabel}>{slot.label}</p>
                    <p className={styles.slotMeta}>
                  {formatModeLabel(slot.mode)} consultation
                  {slot.locationLabel ? ` • ${slot.locationLabel}` : ''}
                  {isBooked ? ' • already booked by you' : ''}
                    </p>
                  </div>
            </label>
          );
        })}
      </div>

      <label className={styles.notesField}>
        <span className={styles.notesLabel}>Booking note (optional)</span>
        <textarea
          className={styles.notesInput}
          value={bookingNotes}
          onChange={(event) => setBookingNotes(event.target.value)}
          placeholder="Share what you'd like support with so the doctor has context."
          rows={4}
          disabled={submitting}
        />
      </label>

      {error ? <div className={styles.errorCard}>{error}</div> : null}
      {successMessage ? (
        <div className={styles.successCard}>
          <p className={styles.successText}>{successMessage}</p>
          <Link className={styles.successLink} href="/patient">
            View in patient portal
          </Link>
        </div>
      ) : null}

      <div className={styles.actions}>
        <button
          className={styles.primaryButton}
          type="button"
          onClick={() => void handleBook()}
          disabled={submitting || loadingAppointments || bookedSlotIds.has(selectedSlotId)}
        >
          {submitting ? 'Booking...' : 'Book consultation'}
        </button>
      </div>
    </article>
  );
}
