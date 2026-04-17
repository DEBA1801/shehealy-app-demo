'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import AdminActionLogPanel from '@/src/features/admin/components/AdminActionLogPanel';
import AdminNotesPanel from '@/src/features/admin/components/AdminNotesPanel';
import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminAppointmentIssue,
  formatAdminDateTime,
  type AdminAppointmentDetail,
} from '@/src/features/admin/lib/adminDoctors';
import { formatDoctorDisplayName } from '@/src/shared/lib/doctorName';

export default function AdminAppointmentDetailPage({ appointmentId }: { appointmentId: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminAppointmentDetail | null>(null);
  const [statusDraft, setStatusDraft] = useState('confirmed');
  const [statusReason, setStatusReason] = useState('');
  const [targetDoctorUserId, setTargetDoctorUserId] = useState('');
  const [targetSlotId, setTargetSlotId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const data = await adminFetchJson<AdminAppointmentDetail>(
          `/api/admin/appointments/${appointmentId}`,
          {
            nextPath: `/admin/appointments/${appointmentId}`,
            method: 'GET',
          }
        );

        if (!active) {
          return;
        }

        setDetail(data);
        setStatusDraft(data.appointment.status);
        setTargetDoctorUserId(data.appointment.doctor_user_id);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the appointment detail.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [appointmentId]);

  const selectedDoctor = useMemo(
    () => detail?.eligible_doctors.find((doctor) => doctor.user_id === targetDoctorUserId) ?? null,
    [detail, targetDoctorUserId]
  );

  async function reload() {
    const data = await adminFetchJson<AdminAppointmentDetail>(`/api/admin/appointments/${appointmentId}`, {
      nextPath: `/admin/appointments/${appointmentId}`,
      method: 'GET',
    });

    setDetail(data);
    setStatusDraft(data.appointment.status);
    setTargetDoctorUserId((current) => current || data.appointment.doctor_user_id);
  }

  async function handleStatusUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);

    try {
      await adminFetchJson<{ success: true }>(`/api/admin/appointments/${appointmentId}`, {
        nextPath: `/admin/appointments/${appointmentId}`,
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: statusDraft,
          reason: statusReason,
        }),
      });

      setStatusReason('');
      await reload();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while updating the appointment.'
      );
    } finally {
      setPending(false);
    }
  }

  async function handleReassign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);

    try {
      await adminFetchJson<{ success: true }>(
        `/api/admin/appointments/${appointmentId}/reassign`,
        {
          nextPath: `/admin/appointments/${appointmentId}`,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            doctor_user_id: targetDoctorUserId,
            slot_id: targetSlotId,
            reason: reassignReason,
          }),
        }
      );

      setReassignReason('');
      setTargetSlotId('');
      await reload();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while reassigning the appointment.'
      );
    } finally {
      setPending(false);
    }
  }

  async function handleCreateNote(noteText: string) {
    const response = await adminFetchJson<{ note: AdminAppointmentDetail['notes'][number] }>(
      `/api/admin/appointments/${appointmentId}/notes`,
      {
        nextPath: `/admin/appointments/${appointmentId}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          note_text: noteText,
        }),
      }
    );

    setDetail((current) =>
      current
        ? {
            ...current,
            notes: [response.note, ...current.notes],
          }
        : current
    );
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Appointment detail</p>
              <h1 className={styles.title}>
                {detail
                  ? `${detail.appointment.patient_name} with ${detail.appointment.doctor_name}`
                  : 'Loading appointment detail'}
              </h1>
              <p className={styles.body}>
                Update status, reassign or reschedule onto a new slot, and capture admin context.
              </p>
            </div>
            <div className={styles.heroActions}>
              <Link className={styles.secondaryButton} href="/admin/appointments">
                Back to appointments
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading appointment detail</h2>
            <p className={styles.sectionBody}>Pulling the exception state, candidate doctors, notes, and audit log.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <p className={styles.noticeTitle}>Admin issue</p>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && detail ? (
          <>
            <section className={styles.panel}>
              <div className={styles.badgeRow}>
                {detail.appointment.issue_types.map((issue) => (
                  <span key={issue} className={styles.badgeDanger}>
                    {formatAdminAppointmentIssue(issue)}
                  </span>
                ))}
              </div>

              <div className={styles.detailsGrid}>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Scheduled start</p>
                  <p className={styles.detailValue}>{formatAdminDateTime(detail.appointment.starts_at)}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Current status</p>
                  <p className={styles.detailValue}>{detail.appointment.status}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Mode</p>
                  <p className={styles.detailValue}>{detail.appointment.consultation_mode}</p>
                </div>
              </div>

              {detail.appointment.consultation_note ? (
                <div className={styles.statusNoticeSuccess}>
                  <p className={styles.noticeTitle}>Consultation note present</p>
                  <p className={styles.helperText}>
                    {detail.appointment.consultation_note.follow_up_plan ??
                      detail.appointment.consultation_note.note_text ??
                      'A consultation note exists for this appointment.'}
                  </p>
                </div>
              ) : (
                <div className={styles.statusNotice}>
                  <p className={styles.noticeTitle}>No consultation note found</p>
                  <p className={styles.helperText}>
                    This appointment is still surfaced as needing note follow-through.
                  </p>
                </div>
              )}
            </section>

            <div className={styles.twoColumnLayout}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Status update</p>
                    <h2 className={styles.sectionTitle}>Change appointment state</h2>
                  </div>
                </div>

                <form className={styles.formStack} onSubmit={handleStatusUpdate}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>New status</span>
                    <select
                      className={styles.selectInput}
                      value={statusDraft}
                      onChange={(event) => setStatusDraft(event.target.value)}
                    >
                      {[
                        'payment_pending',
                        'requested',
                        'confirmed',
                        'completed',
                        'cancelled',
                        'no_show',
                        'payment_failed',
                        'payment_expired',
                      ].map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Reason</span>
                    <textarea
                      className={styles.textArea}
                      rows={4}
                      value={statusReason}
                      onChange={(event) => setStatusReason(event.target.value)}
                      placeholder="Explain why this appointment state is being changed."
                    />
                  </label>
                  <div className={styles.actionRow}>
                    <button className={styles.primaryButton} type="submit" disabled={pending}>
                      {pending ? 'Saving...' : 'Save status'}
                    </button>
                  </div>
                </form>
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Reassign or reschedule</p>
                    <h2 className={styles.sectionTitle}>Move this appointment to another eligible slot</h2>
                  </div>
                </div>

                <form className={styles.formStack} onSubmit={handleReassign}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Target doctor</span>
                    <select
                      className={styles.selectInput}
                      value={targetDoctorUserId}
                      onChange={(event) => {
                        setTargetDoctorUserId(event.target.value);
                        setTargetSlotId('');
                      }}
                    >
                      {detail.eligible_doctors.map((doctor) => (
                        <option key={doctor.user_id} value={doctor.user_id}>
                          {formatDoctorDisplayName(doctor.full_name)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Target slot</span>
                    <select
                      className={styles.selectInput}
                      value={targetSlotId}
                      onChange={(event) => setTargetSlotId(event.target.value)}
                    >
                      <option value="">Select a slot</option>
                      {(selectedDoctor?.available_slots ?? []).map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {formatAdminDateTime(slot.starts_at)} • {slot.mode}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Reason</span>
                    <textarea
                      className={styles.textArea}
                      rows={4}
                      value={reassignReason}
                      onChange={(event) => setReassignReason(event.target.value)}
                      placeholder="Explain why this appointment is being reassigned or rescheduled."
                    />
                  </label>
                  <div className={styles.actionRow}>
                    <button className={styles.primaryButton} type="submit" disabled={pending}>
                      {pending ? 'Saving...' : 'Reassign appointment'}
                    </button>
                  </div>
                </form>
              </section>
            </div>

            <div className={styles.twoColumnLayout}>
              <AdminNotesPanel notes={detail.notes} onSubmit={handleCreateNote} />
              <AdminActionLogPanel actions={detail.recent_actions} />
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}
