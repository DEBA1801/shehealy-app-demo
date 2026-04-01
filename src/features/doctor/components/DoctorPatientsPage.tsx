'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import type { DoctorAssignedPatient } from '@/src/features/doctor/lib/doctorPortal';

type DoctorPatientsResponse = { patients: DoctorAssignedPatient[] } | { error: string };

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

function formatCareStatusLabel(status: DoctorAssignedPatient['care_status']): string {
  switch (status) {
    case 'new_patient':
      return 'New patient';
    case 'ongoing_care':
      return 'Ongoing care';
    case 'high_attention':
      return 'High attention';
    case 'awaiting_response':
      return 'Awaiting response';
    case 'completed_care':
      return 'Completed care';
    default:
      return 'Patient status';
  }
}

function formatPatientContact(patient: DoctorAssignedPatient): string {
  const parts = [
    patient.patient_phone_number ? `Phone ${patient.patient_phone_number}` : 'Phone unavailable',
    patient.patient_email ?? 'Email unavailable',
  ];

  return parts.join(' • ');
}

function formatPatientDemographics(patient: DoctorAssignedPatient): string {
  const parts = [
    patient.patient_age !== null ? `${patient.patient_age} years` : 'Age unavailable',
    patient.patient_gender ?? 'Gender unavailable',
  ];

  return parts.join(' • ');
}

export default function DoctorPatientsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [patients, setPatients] = useState<DoctorAssignedPatient[]>([]);
  const [careFilter, setCareFilter] = useState<'all' | DoctorAssignedPatient['care_status']>('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'due' | 'follow_up'>('all');
  const [sortBy, setSortBy] = useState<'last_contact' | 'follow_up_due' | 'assessment' | 'urgency'>('urgency');
  const [updatingPatientId, setUpdatingPatientId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPatients() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          window.location.href = '/auth?type=doctor&next=%2Fdoctor%2Fpatients';
          return;
        }

        const response = await fetch('/api/doctor/patients', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        const data = (await response.json()) as DoctorPatientsResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !('patients' in data)) {
          throw new Error('error' in data ? data.error : 'Failed to load assigned patients.');
        }

        setPatients(data.patients);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading patients.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadPatients();

    return () => {
      active = false;
    };
  }, []);

  const filteredPatients = useMemo(() => {
    const next = [...patients].filter((patient) => {
      if (careFilter !== 'all' && patient.care_status !== careFilter) {
        return false;
      }

      if (reviewFilter === 'due') {
        const isDue =
          patient.care_status === 'high_attention' ||
          (patient.next_review_due_at
            ? new Date(patient.next_review_due_at).getTime() <= Date.now()
            : false);

        if (!isDue) {
          return false;
        }
      }

      if (reviewFilter === 'follow_up' && patient.due_follow_up_count === 0) {
        return false;
      }

      return true;
    });

    next.sort((left, right) => {
      if (sortBy === 'follow_up_due') {
        return right.due_follow_up_count - left.due_follow_up_count;
      }

      if (sortBy === 'assessment') {
        return (
          new Date(right.latest_assessment_at ?? 0).getTime() -
          new Date(left.latest_assessment_at ?? 0).getTime()
        );
      }

      if (sortBy === 'last_contact') {
        return (
          new Date(right.last_contact_at ?? 0).getTime() -
          new Date(left.last_contact_at ?? 0).getTime()
        );
      }

      const urgencyScore = (patient: DoctorAssignedPatient) =>
        (patient.care_status === 'high_attention' ? 4 : 0) +
        (patient.latest_chat_escalation ? 3 : 0) +
        Math.min(patient.due_follow_up_count, 2) +
        (patient.latest_chat_severity === 'high' ? 2 : patient.latest_chat_severity === 'medium' ? 1 : 0);

      return urgencyScore(right) - urgencyScore(left);
    });

    return next;
  }, [careFilter, patients, reviewFilter, sortBy]);

  async function markPatientReviewed(patient: DoctorAssignedPatient) {
    setUpdatingPatientId(patient.patient_user_id);
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        window.location.href = '/auth?type=doctor&next=%2Fdoctor%2Fpatients';
        return;
      }

      const response = await fetch('/api/doctor/patients', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          patient_user_id: patient.patient_user_id,
          latest_appointment_id: patient.latest_appointment.id,
          care_status: patient.care_status,
          notes: patient.care_status_note,
          next_review_due_at: patient.next_review_due_at,
          mark_reviewed: true,
        }),
      });

      const data = (await response.json()) as { success?: true; error?: string };

      if (!response.ok || data.error) {
        throw new Error(data.error ?? 'Failed to update patient review status.');
      }

      setPatients((current) =>
        current.map((entry) =>
          entry.patient_user_id === patient.patient_user_id
            ? {
                ...entry,
                last_reviewed_at: new Date().toISOString(),
              }
            : entry
        )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while marking the patient as reviewed.'
      );
    } finally {
      setUpdatingPatientId(null);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Patients</p>
            <h1 className={styles.title}>Assigned patient list</h1>
            <p className={styles.body}>
              Review patients who have booked with you, their latest consultation
              status, and the latest assessment summary available in SheHealy.
            </p>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading patients</h2>
            <p className={styles.sectionBody}>Pulling together your assigned patients.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Patients issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.kicker}>Care list</p>
                <h2 className={styles.sectionTitle}>Current assigned patients</h2>
                <p className={styles.sectionBody}>
                  Sort by urgency, last contact, or assessment freshness and jump straight into
                  review work.
                </p>
              </div>
            </div>

            <div className={styles.toolbarRow}>
              <label className={styles.toolbarField}>
                <span className={styles.inputLabel}>Care status</span>
                <select
                  className={styles.input}
                  value={careFilter}
                  onChange={(event) =>
                    setCareFilter(
                      event.target.value as 'all' | DoctorAssignedPatient['care_status']
                    )
                  }
                >
                  <option value="all">All patients</option>
                  <option value="new_patient">New patient</option>
                  <option value="ongoing_care">Ongoing care</option>
                  <option value="high_attention">High attention</option>
                  <option value="awaiting_response">Awaiting response</option>
                  <option value="completed_care">Completed care</option>
                </select>
              </label>

              <label className={styles.toolbarField}>
                <span className={styles.inputLabel}>Review queue</span>
                <select
                  className={styles.input}
                  value={reviewFilter}
                  onChange={(event) =>
                    setReviewFilter(event.target.value as 'all' | 'due' | 'follow_up')
                  }
                >
                  <option value="all">All</option>
                  <option value="due">Needs review</option>
                  <option value="follow_up">Due follow-up</option>
                </select>
              </label>

              <label className={styles.toolbarField}>
                <span className={styles.inputLabel}>Sort by</span>
                <select
                  className={styles.input}
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(
                      event.target.value as
                        | 'last_contact'
                        | 'follow_up_due'
                        | 'assessment'
                        | 'urgency'
                    )
                  }
                >
                  <option value="urgency">Urgency</option>
                  <option value="last_contact">Last contact</option>
                  <option value="follow_up_due">Follow-up due</option>
                  <option value="assessment">Latest assessment</option>
                </select>
              </label>
            </div>

            <div className={styles.stack}>
              {filteredPatients.length > 0 ? (
                filteredPatients.map((patient) => (
                  <article key={patient.patient_user_id} className={styles.itemCard}>
                    <div className={styles.itemTop}>
                      <div>
                        <h3 className={styles.itemTitle}>{patient.patient_name}</h3>
                        <p className={styles.itemMeta}>
                          {formatPatientContact(patient)} • Latest consultation{' '}
                          {patient.latest_appointment.status}
                        </p>
                      </div>
                      <div className={styles.tagRow}>
                        <span
                          className={`${styles.statusBadge} ${
                            patient.care_status === 'high_attention'
                              ? styles.statusNeedsChanges
                              : patient.care_status === 'completed_care'
                                ? styles.statusApproved
                                : styles.statusPending
                          }`}
                        >
                          {formatCareStatusLabel(patient.care_status)}
                        </span>
                        {patient.due_follow_up_count > 0 ? (
                          <span className={`${styles.statusBadge} ${styles.statusNeedsChanges}`}>
                            {patient.due_follow_up_count} due
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className={styles.detailListCompact}>
                      <div className={styles.detailRowCompact}>
                        <span className={styles.detailLabel}>Doctor brief</span>
                        <span className={styles.detailValue}>
                          {patient.doctor_brief.summary ??
                            'No completed assessment summary is available yet for this patient.'}
                        </span>
                      </div>
                      {patient.doctor_brief.since_last_visit ? (
                        <div className={styles.detailRowCompact}>
                          <span className={styles.detailLabel}>Since last visit</span>
                          <span className={styles.detailValue}>
                            {patient.doctor_brief.since_last_visit}
                          </span>
                        </div>
                      ) : null}
                      <div className={styles.detailRowCompact}>
                        <span className={styles.detailLabel}>Profile</span>
                        <span className={styles.detailValue}>
                          {formatPatientDemographics(patient)}
                        </span>
                      </div>
                      <div className={styles.detailRowCompact}>
                        <span className={styles.detailLabel}>Workflow</span>
                        <span className={styles.detailValue}>
                          {patient.open_follow_up_count} open follow-up
                          {patient.open_follow_up_count === 1 ? '' : 's'} • Last contact{' '}
                          {formatDateTime(patient.last_contact_at)}
                        </span>
                      </div>
                      <div className={styles.detailRowCompact}>
                        <span className={styles.detailLabel}>Assessment</span>
                        <span className={styles.detailValue}>
                          Latest activity {formatDateTime(patient.latest_assessment_at)}
                        </span>
                      </div>
                    </div>
                    {patient.doctor_brief.risk_flags.length > 0 ? (
                      <div className={styles.tagRow}>
                        {patient.doctor_brief.risk_flags.slice(0, 3).map((flag) => (
                          <span key={flag} className={`${styles.tag} ${styles.warningTag}`}>
                            {flag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {patient.doctor_brief.snapshot_points.length > 0 ? (
                      <div className={styles.tagRow}>
                        {patient.doctor_brief.snapshot_points.map((point) => (
                          <span key={point} className={styles.tag}>
                            {point}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <p className={styles.itemMeta}>
                      Last reviewed: {formatDateTime(patient.last_reviewed_at)} • Next review due:{' '}
                      {formatDateTime(patient.next_review_due_at)}
                    </p>
                    {patient.care_status_note?.trim() ? (
                      <p className={styles.itemBody}>{patient.care_status_note}</p>
                    ) : null}
                    <div className={styles.inlineActions}>
                      <Link
                        className={styles.inlineLink}
                        scroll
                        href={`/doctor/consultations/${patient.latest_appointment.id}`}
                      >
                        Open timeline
                      </Link>
                      <Link
                        className={styles.inlineLinkMuted}
                        scroll
                        href={`/doctor/consultations/${patient.latest_appointment.id}?focus=follow-up`}
                      >
                        Add follow-up
                      </Link>
                      <button
                        className={styles.secondaryButton}
                        type="button"
                        onClick={() => void markPatientReviewed(patient)}
                        disabled={updatingPatientId === patient.patient_user_id}
                      >
                        {updatingPatientId === patient.patient_user_id
                          ? 'Updating...'
                          : 'Mark reviewed'}
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <article className={styles.itemCard}>
                  <p className={styles.itemTitle}>No patients assigned yet</p>
                  <p className={styles.itemBody}>
                    Once patients book consultations with you, they will appear here.
                  </p>
                </article>
              )}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
