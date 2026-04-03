'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import type { DoctorRecord } from '@/src/shared/lib/doctors';
import type {
  PatientDashboardAppointment,
  PatientPaginatedCollection,
} from '@/src/features/patient/lib/patientPortal';
import type { AppointmentRecord } from '@/src/shared/lib/appointments';
import styles from '@/src/features/patient/components/DoctorBookingCard.module.css';

type DoctorBookingCardProps = {
  doctor: DoctorRecord;
  initialSelectedSlotId?: string;
};

type AppointmentsApiResponse =
  | PatientPaginatedCollection<PatientDashboardAppointment>
  | { error: string };

type CreateAppointmentApiResponse =
  | { appointment: AppointmentRecord }
  | {
      error: string;
      error_code?: 'consultation_profile_incomplete';
      missing_fields?: string[];
      redirect_to?: string;
    };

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

function getLocalDateKey(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value.slice(0, 10);
  }

  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return offsetDate.toISOString().slice(0, 10);
}

function formatDateOptionLabel(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function formatTimeRangeLabel(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Time unavailable';
  }

  const formatter = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });

  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

export default function DoctorBookingCard({
  doctor,
  initialSelectedSlotId,
}: DoctorBookingCardProps) {
  const router = useRouter();
  const hasOpenSlots = doctor.slots.length > 0;
  const initialSlotId =
    doctor.slots.some((slot) => slot.id === initialSelectedSlotId)
      ? initialSelectedSlotId ?? ''
      : '';
  const [selectedSlotId, setSelectedSlotId] = useState(initialSlotId);
  const [bookingNotes, setBookingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<PatientDashboardAppointment[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState(
    initialSlotId
      ? getLocalDateKey(
          doctor.slots.find((slot) => slot.id === initialSlotId)?.startsAt ?? ''
        )
      : ''
  );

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

        const response = await fetch('/api/patient/appointments?bucket=upcoming&limit=50', {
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

        setAppointments(Array.isArray(data.items) ? data.items : []);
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

  const slotGroups = useMemo(() => {
    const grouped = new Map<
      string,
      {
        key: string;
        label: string;
        slots: DoctorRecord['slots'];
      }
    >();

    for (const slot of doctor.slots) {
      const key = getLocalDateKey(slot.startsAt);
      const existing = grouped.get(key);

      if (existing) {
        existing.slots.push(slot);
        continue;
      }

      grouped.set(key, {
        key,
        label: formatDateOptionLabel(slot.startsAt),
        slots: [slot],
      });
    }

    return [...grouped.values()];
  }, [doctor.slots]);

  const selectedGroup = slotGroups.find((group) => group.key === selectedDateKey) ?? null;
  const selectedDateSlots = selectedGroup?.slots ?? [];

  useEffect(() => {
    if (!selectedGroup) {
      if (selectedDateKey && !slotGroups.some((group) => group.key === selectedDateKey)) {
        setSelectedDateKey('');
      }
      if (selectedSlotId) {
        setSelectedSlotId('');
      }
      return;
    }

    const slotStillVisible = selectedDateSlots.some((slot) => slot.id === selectedSlotId);

    if (slotStillVisible) {
      return;
    }
    setSelectedSlotId('');
  }, [selectedDateKey, selectedDateSlots, selectedGroup, selectedSlotId, slotGroups]);

  const selectedSlot = doctor.slots.find((slot) => slot.id === selectedSlotId) ?? null;
  const canSubmitBooking =
    Boolean(selectedDateKey) &&
    Boolean(selectedSlotId) &&
    !bookedSlotIds.has(selectedSlotId) &&
    !loadingAppointments &&
    !submitting;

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
          doctor_profile_path: `/patient/doctors/${doctor.id}?slot=${encodeURIComponent(selectedSlotId)}`,
        }),
      });

      const data = (await response.json()) as CreateAppointmentApiResponse;

      if (
        !response.ok &&
        'error_code' in data &&
        data.error_code === 'consultation_profile_incomplete' &&
        data.redirect_to
      ) {
        router.push(data.redirect_to);
        return;
      }

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to create your appointment.'
        );
      }

      setAppointments((current) => [
        ...current,
        {
          id: data.appointment.id,
          slot_id: data.appointment.slot_id,
          doctor_user_id: data.appointment.doctor_user_id,
          doctor_slug: data.appointment.doctor_slug,
          doctor_name: data.appointment.doctor_name,
          doctor_title: data.appointment.doctor_title,
          consultation_mode: data.appointment.consultation_mode,
          starts_at: data.appointment.starts_at,
          booked_at: data.appointment.booked_at,
          updated_at: data.appointment.updated_at,
          status: data.appointment.status,
          booking_notes: data.appointment.booking_notes,
        },
      ]);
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
        {hasOpenSlots
          ? 'This is a two-step booking flow: first choose an available date, then select a time.'
          : "This doctor doesn't have an open slot right now. Please check back later."}
      </p>

      {hasOpenSlots ? (
        <>
          <div className={styles.selectionStack}>
            <div className={styles.group}>
              <p className={styles.groupLabel}>Step 1: Choose an available date</p>
              <div className={styles.dateGrid}>
                {slotGroups.map((group) => {
                  const availableCount = group.slots.filter((slot) => !bookedSlotIds.has(slot.id)).length;

                  return (
                    <button
                      key={group.key}
                      className={`${styles.dateCard} ${
                        selectedGroup?.key === group.key ? styles.dateCardActive : ''
                      }`.trim()}
                      type="button"
                      onClick={() => {
                        if (selectedDateKey === group.key) {
                          setSelectedDateKey('');
                          setSelectedSlotId('');
                          return;
                        }

                        setSelectedDateKey(group.key);
                        setSelectedSlotId('');
                      }}
                    >
                      <span className={styles.dateTitle}>{group.label}</span>
                      <span className={styles.dateMeta}>
                        {availableCount} time slot{availableCount === 1 ? '' : 's'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.group}>
              <p className={styles.groupLabel}>
                Step 2: Choose a time {selectedGroup ? `for ${selectedGroup.label}` : ''}
              </p>
              {selectedGroup ? (
                <div className={styles.timeGrid}>
                  {selectedDateSlots.map((slot) => {
                    const isBooked = bookedSlotIds.has(slot.id);

                    return (
                      <label
                        key={slot.id}
                        className={`${styles.timeCard} ${selectedSlotId === slot.id ? styles.timeCardActive : ''} ${
                          isBooked ? styles.slotCardBooked : ''
                        }`.trim()}
                      >
                        <input
                          className={styles.timeInput}
                          type="checkbox"
                          value={slot.id}
                          checked={selectedSlotId === slot.id}
                          onChange={() => {
                            if (selectedSlotId === slot.id) {
                              setSelectedSlotId('');
                              return;
                            }

                            setSelectedSlotId(slot.id);
                          }}
                          disabled={isBooked || submitting}
                        />
                        <div>
                          <p className={styles.timeLabel}>
                            {formatTimeRangeLabel(slot.startsAt, slot.endsAt)}
                          </p>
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
              ) : (
                <p className={styles.helperText}>Select a date in Step 1 to view available times.</p>
              )}
            </div>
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
        </>
      ) : (
        <div className={styles.noticeCard}>
          <p className={styles.noticeTitle}>No open slots right now</p>
          <p className={styles.helperText}>
            This doctor doesn&apos;t have an open slot right now. Please check back later.
          </p>
        </div>
      )}

      {error ? <div className={styles.errorCard}>{error}</div> : null}
      {successMessage ? (
        <div className={styles.successCard}>
          <p className={styles.successText}>{successMessage}</p>
          <Link className={styles.successLink} href="/patient">
            View in patient portal
          </Link>
        </div>
      ) : null}

      {hasOpenSlots ? (
        <div className={styles.actions}>
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => void handleBook()}
            disabled={!canSubmitBooking}
          >
            {submitting ? 'Booking...' : 'Book consultation'}
          </button>
        </div>
      ) : null}
    </article>
  );
}
