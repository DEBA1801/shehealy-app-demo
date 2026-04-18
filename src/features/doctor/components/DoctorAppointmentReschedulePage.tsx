'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { DoctorPortalLoadingState } from '@/src/features/doctor/components/DoctorPortalStates';
import type { DoctorAppointmentRescheduleData } from '@/src/features/doctor/lib/doctorPortal';
import PhotoInitialsAvatar from '@/src/shared/components/PhotoInitialsAvatar';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';
import styles from '@/src/features/doctor/components/DoctorAppointmentReschedulePage.module.css';

function toDateInputValue(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const normalized = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return normalized.toISOString().slice(0, 10);
}

function toTimeInputValue(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatLongDateTimeRange(startsAt: string, endsAt: string | null): string {
  const start = new Date(startsAt);
  const end = endsAt ? new Date(endsAt) : null;

  if (Number.isNaN(start.getTime())) {
    return 'Current appointment time unavailable';
  }

  const startLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(start);

  if (!end || Number.isNaN(end.getTime())) {
    return startLabel;
  }

  return `${startLabel} - ${new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(end)}`;
}

function formatDuration(durationMinutes: number | null): string {
  if (durationMinutes === null || durationMinutes <= 0) {
    return 'Pending';
  }

  return `${durationMinutes} min`;
}

function getPatientInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) {
    return 'SH';
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
}

export default function DoctorAppointmentReschedulePage({
  appointmentId,
}: {
  appointmentId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [data, setData] = useState<DoctorAppointmentRescheduleData | null>(null);
  const [dateValue, setDateValue] = useState('');
  const [startTimeValue, setStartTimeValue] = useState('');
  const [endTimeValue, setEndTimeValue] = useState('');
  const [reason, setReason] = useState('');
  const [notifyPatient, setNotifyPatient] = useState(true);
  const [notifyDoctor, setNotifyDoctor] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadRescheduleData() {
      setLoading(true);
      setError(null);

      try {
        const response = await clientAuthedFetchJson<DoctorAppointmentRescheduleData>(
          `/api/doctor/appointments/${appointmentId}/reschedule`,
          {
            onMissingSession: () => {
              window.location.href = `/auth?type=doctor&next=%2Fdoctor%2Fappointments%2F${appointmentId}%2Freschedule`;
            },
            defaultErrorMessage: 'Failed to load the appointment reschedule details.',
          }
        );

        if (!active) {
          return;
        }

        setData(response);
        setDateValue(toDateInputValue(response.appointment.starts_at));
        setStartTimeValue(toTimeInputValue(response.appointment.starts_at));
        setEndTimeValue(toTimeInputValue(response.appointment.ends_at ?? response.appointment.starts_at));
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the reschedule page.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRescheduleData();

    return () => {
      active = false;
    };
  }, [appointmentId]);

  const combinedStart = useMemo(() => {
    if (!dateValue || !startTimeValue) {
      return null;
    }

    return new Date(`${dateValue}T${startTimeValue}:00`);
  }, [dateValue, startTimeValue]);

  const combinedEnd = useMemo(() => {
    if (!dateValue || !endTimeValue) {
      return null;
    }

    return new Date(`${dateValue}T${endTimeValue}:00`);
  }, [dateValue, endTimeValue]);

  async function submitReschedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!combinedStart || !combinedEnd || Number.isNaN(combinedStart.getTime()) || Number.isNaN(combinedEnd.getTime())) {
      setError('Please choose a valid date and time range.');
      return;
    }

    setSaving(true);
    setError(null);
    setInfo(null);

    try {
      const response = await clientAuthedFetchJson<DoctorAppointmentRescheduleData>(
        `/api/doctor/appointments/${appointmentId}/reschedule`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            starts_at: combinedStart.toISOString(),
            ends_at: combinedEnd.toISOString(),
            reason,
            notify_patient: notifyPatient,
            notify_doctor: notifyDoctor,
          }),
          onMissingSession: () => {
            window.location.href = `/auth?type=doctor&next=%2Fdoctor%2Fappointments%2F${appointmentId}%2Freschedule`;
          },
          defaultErrorMessage: 'Failed to reschedule the appointment.',
        }
      );

      setData(response);
      setInfo('Appointment rescheduled successfully.');
      router.push('/doctor/appointments?notice=rescheduled');
      router.refresh();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while rescheduling the appointment.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className={styles.page}>
      {loading ? (
        <DoctorPortalLoadingState
          title="Loading reschedule form"
          body="Pulling together the appointment details and current schedule context."
        />
      ) : null}

      {!loading && error && !data ? (
        <section className={styles.errorCard}>
          <h2 className={styles.sectionTitle}>Reschedule unavailable</h2>
          <p className={styles.sectionBody}>{error}</p>
        </section>
      ) : null}

      {!loading && data ? (
        <>
          <header className={styles.header}>
            <button type="button" className={styles.backButton} onClick={() => router.back()}>
              <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                <path d="M11.75 4.5 6.25 10l5.5 5.5" />
              </svg>
            </button>
            <div>
              <h1 className={styles.pageTitle}>Reschedule Appointment</h1>
            </div>
          </header>

          <div className={styles.layout}>
            <section className={styles.formCard}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>Reschedule Information</h2>
                <p className={styles.cardBody}>Select a new date and time for the appointment.</p>
              </div>

              <form className={styles.form} onSubmit={submitReschedule}>
                <section className={styles.currentAppointmentStrip}>
                  <span className={styles.stripIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <rect x="3" y="4.25" width="14" height="12.5" rx="2" />
                      <path d="M6.25 2.75v3M13.75 2.75v3M3 8h14" />
                    </svg>
                  </span>
                  <div>
                    <p className={styles.stripTitle}>Current Appointment</p>
                    <p className={styles.stripBody}>
                      {formatLongDateTimeRange(
                        data.appointment.starts_at,
                        data.appointment.ends_at
                      )}
                    </p>
                  </div>
                </section>

                <div className={styles.fieldGrid}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>New Date</span>
                    <input
                      className={styles.input}
                      type="date"
                      value={dateValue}
                      onChange={(event) => setDateValue(event.target.value)}
                      required
                    />
                  </label>

                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Start Time</span>
                    <input
                      className={styles.input}
                      type="time"
                      value={startTimeValue}
                      onChange={(event) => setStartTimeValue(event.target.value)}
                      required
                    />
                  </label>

                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>End Time</span>
                    <input
                      className={styles.input}
                      type="time"
                      value={endTimeValue}
                      onChange={(event) => setEndTimeValue(event.target.value)}
                      required
                    />
                  </label>
                </div>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Reason for Rescheduling</span>
                  <textarea
                    className={`${styles.input} ${styles.textarea}`.trim()}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Please provide a reason for rescheduling this appointment"
                    rows={4}
                  />
                </label>

                <p className={styles.helperText}>
                  This information will be used for record-keeping purposes.
                </p>

                <section className={styles.notificationsSection}>
                  <h3 className={styles.notificationsTitle}>Notifications</h3>
                  <label className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={notifyPatient}
                      onChange={(event) => setNotifyPatient(event.target.checked)}
                    />
                    <span>Notify patient about the rescheduled appointment</span>
                  </label>
                  <label className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={notifyDoctor}
                      onChange={(event) => setNotifyDoctor(event.target.checked)}
                    />
                    <span>Notify doctor about the rescheduled appointment</span>
                  </label>
                </section>

                {error ? <p className={styles.formError}>{error}</p> : null}
                {info ? <p className={styles.formInfo}>{info}</p> : null}

                <div className={styles.formActions}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => router.back()}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button type="submit" className={styles.primaryButton} disabled={saving}>
                    <span className={styles.buttonIcon} aria-hidden="true">
                      <svg viewBox="0 0 20 20" focusable="false">
                        <rect x="3" y="4.25" width="14" height="12.5" rx="2" />
                        <path d="M6.25 2.75v3M13.75 2.75v3M3 8h14" />
                      </svg>
                    </span>
                    <span>{saving ? 'Rescheduling...' : 'Reschedule Appointment'}</span>
                  </button>
                </div>
              </form>
            </section>

            <aside className={styles.detailCard}>
              <h2 className={styles.cardTitle}>Appointment Details</h2>

              <div className={styles.identityRow}>
                <PhotoInitialsAvatar
                  src={data.appointment.patient_photo_url}
                  initials={getPatientInitials(data.appointment.patient_name)}
                  className={styles.avatar}
                  imageClassName={styles.avatarImage}
                />
                <div>
                  <p className={styles.detailLabel}>Patient</p>
                  <p className={styles.detailValue}>{data.appointment.patient_name}</p>
                </div>
              </div>

              <div className={styles.detailGroup}>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Doctor</span>
                  <span className={styles.detailValue}>{data.appointment.doctor_name}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Duration</span>
                  <span className={styles.detailValue}>
                    {formatDuration(data.appointment.duration_minutes)}
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Type</span>
                  <span className={styles.detailValue}>{data.appointment.appointment_type}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Mode</span>
                  <span className={styles.detailValue}>{data.appointment.consultation_mode.replace(/_/g, ' ')}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Location</span>
                  <span className={styles.detailValue}>
                    {data.appointment.location_label ?? 'Online'}
                  </span>
                </div>
              </div>
            </aside>
          </div>
        </>
      ) : null}
    </main>
  );
}
