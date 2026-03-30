'use client';

import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import type { DoctorConsultationDetail } from '@/src/features/doctor/lib/doctorPortal';

type DoctorConsultationResponse = DoctorConsultationDetail | { error: string };

type DoctorConsultationDetailPageProps = {
  appointmentId: string;
};

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return 'Not available';
  }

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function DoctorConsultationDetailPage({
  appointmentId,
}: DoctorConsultationDetailPageProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [showSuccessState, setShowSuccessState] = useState(false);
  const [detail, setDetail] = useState<DoctorConsultationDetail | null>(null);
  const [status, setStatus] = useState('requested');
  const [noteText, setNoteText] = useState('');
  const [prescriptionText, setPrescriptionText] = useState('');
  const [followUpPlan, setFollowUpPlan] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDetail() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          window.location.href = `/auth?type=doctor&next=${encodeURIComponent(`/doctor/consultations/${appointmentId}`)}`;
          return;
        }

        const response = await fetch(`/api/doctor/appointments/${appointmentId}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        const data = (await response.json()) as DoctorConsultationResponse;

        if (!active) {
          return;
        }

        if (!response.ok || 'error' in data) {
          throw new Error('error' in data ? data.error : 'Failed to load consultation.');
        }

        setDetail(data);
        setStatus(data.appointment.status);
        setNoteText(data.note?.note_text ?? '');
        setPrescriptionText(data.note?.prescription_text ?? '');
        setFollowUpPlan(data.note?.follow_up_plan ?? '');
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the consultation.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDetail();

    return () => {
      active = false;
    };
  }, [appointmentId]);

  async function saveConsultation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaveState('idle');
    setError(null);
    setShowSuccessState(false);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        window.location.href = `/auth?type=doctor&next=${encodeURIComponent(`/doctor/consultations/${appointmentId}`)}`;
        return;
      }

      const response = await fetch(`/api/doctor/appointments/${appointmentId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          status,
          note_text: noteText,
          prescription_text: prescriptionText,
          follow_up_plan: followUpPlan,
        }),
      });

      const data = (await response.json()) as DoctorConsultationResponse;

      if (!response.ok || 'error' in data) {
        throw new Error('error' in data ? data.error : 'Failed to save consultation.');
      }

      setDetail(data);
      setStatus(data.appointment.status);
      setNoteText(data.note?.note_text ?? '');
      setPrescriptionText(data.note?.prescription_text ?? '');
      setFollowUpPlan(data.note?.follow_up_plan ?? '');
      setSaveState('saved');
      window.setTimeout(() => {
        setShowSuccessState(true);
      }, 500);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while saving the consultation.'
      );
    } finally {
      setSaving(false);
    }
  }

  function handleEditAgain() {
    setShowSuccessState(false);
    setSaveState('idle');
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Consultation</p>
            <h1 className={styles.title}>Consultation detail and notes</h1>
            <p className={styles.body}>
              Review the patient context, update consultation status, and save notes
              or prescriptions for follow-up.
            </p>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading consultation</h2>
            <p className={styles.sectionBody}>Pulling together patient context and notes.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Consultation issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && detail ? (
          <>
            <section className={styles.summaryGrid}>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Patient</p>
                <p className={styles.summaryValue}>{detail.appointment.patient_name}</p>
              </article>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Consultation time</p>
                <p className={styles.summaryValue}>{formatDateTime(detail.appointment.starts_at)}</p>
              </article>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Current status</p>
                <p className={styles.summaryValue}>{detail.appointment.status}</p>
              </article>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Patient context</p>
                  <h2 className={styles.sectionTitle}>Latest summary</h2>
                </div>
              </div>
              <p className={styles.body}>
                {detail.latest_assessment_summary ??
                  'No completed assessment summary is available for this patient yet.'}
              </p>
              <p className={styles.sectionBody}>
                Latest assessment activity: {formatDateTime(detail.latest_assessment_at)}
              </p>
              <p className={styles.sectionBody}>
                Booking note: {detail.appointment.booking_notes?.trim() || 'No booking note was added.'}
              </p>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Clinical workflow</p>
                  <h2 className={styles.sectionTitle}>Status and notes</h2>
                </div>
              </div>

              {!detail.notes_available ? (
                <section className={styles.infoCard}>
                  <h2 className={styles.sectionTitle}>Notes unavailable</h2>
                  <p className={styles.sectionBody}>
                    Consultation status can still be updated, but notes and prescriptions
                    are unavailable until the `doctor_consultation_notes` table exists in
                    Supabase.
                  </p>
                </section>
              ) : null}

              {showSuccessState ? (
                <section className={`${styles.infoCard} ${styles.successCard}`}>
                  <h2 className={styles.sectionTitle}>Consultation saved</h2>
                  <p className={styles.sectionBody}>
                    Your status update and consultation notes were saved successfully.
                  </p>
                  <div className={styles.detailListCompact}>
                    <div className={styles.detailRowCompact}>
                      <span className={styles.detailLabel}>Saved status</span>
                      <span className={styles.detailValue}>{detail.appointment.status}</span>
                    </div>
                    {detail.notes_available ? (
                      <>
                        <div className={styles.detailRowCompact}>
                          <span className={styles.detailLabel}>Prescription</span>
                          <span className={styles.detailValue}>
                            {detail.note?.prescription_text?.trim() || 'Not added'}
                          </span>
                        </div>
                        <div className={styles.detailRowCompact}>
                          <span className={styles.detailLabel}>Follow-up plan</span>
                          <span className={styles.detailValue}>
                            {detail.note?.follow_up_plan?.trim() || 'Not added'}
                          </span>
                        </div>
                      </>
                    ) : null}
                  </div>
                  <div className={styles.inlineActions}>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={handleEditAgain}
                    >
                      Edit again
                    </button>
                  </div>
                </section>
              ) : (
                <form className={styles.formStack} onSubmit={saveConsultation}>
                  <select className={styles.input} value={status} onChange={(event) => setStatus(event.target.value)}>
                    <option value="requested">Requested</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="no_show">No show</option>
                  </select>
                  <textarea className={styles.textarea} value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="Consultation notes" disabled={!detail.notes_available} />
                  <textarea className={styles.textarea} value={prescriptionText} onChange={(event) => setPrescriptionText(event.target.value)} placeholder="Prescriptions or medications" disabled={!detail.notes_available} />
                  <textarea className={styles.textarea} value={followUpPlan} onChange={(event) => setFollowUpPlan(event.target.value)} placeholder="Follow-up plan" disabled={!detail.notes_available} />
                  <button className={styles.primaryButton} type="submit" disabled={saving}>
                    {saving ? 'Saving...' : saveState === 'saved' ? 'Saved' : 'Save consultation'}
                  </button>
                </form>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
