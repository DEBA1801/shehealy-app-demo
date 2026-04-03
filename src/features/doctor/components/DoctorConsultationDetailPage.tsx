'use client';

import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import type {
  DoctorAppointmentOutcome,
  DoctorCareStatus,
  DoctorConsultationDetail,
  DoctorFollowUpTaskType,
} from '@/src/features/doctor/lib/doctorPortal';

type DoctorConsultationResponse = DoctorConsultationDetail | { error: string };

type DoctorConsultationDetailPageProps = {
  appointmentId: string;
};

const NOTE_TEMPLATES: Record<
  'progress_review' | 'high_attention' | 'medication_follow_up',
  {
    presentingConcern: string;
    clinicalObservations: string;
    carePlan: string;
    appointmentOutcome: DoctorAppointmentOutcome;
    careStatus: DoctorCareStatus;
    followUpTaskType: DoctorFollowUpTaskType;
  }
> = {
  progress_review: {
    presentingConcern: 'Follow-up review of current symptoms, coping, and daily functioning.',
    clinicalObservations:
      'Patient engaged well. Symptoms and functioning were reviewed against the previous visit. No acute concerns identified during today\'s consultation.',
    carePlan:
      'Continue the current support plan, review symptom changes, and monitor functioning until the next scheduled follow-up.',
    appointmentOutcome: 'routine_follow_up',
    careStatus: 'ongoing_care',
    followUpTaskType: 'follow_up_visit',
  },
  high_attention: {
    presentingConcern: 'Escalated review requested due to recent symptom burden and support needs.',
    clinicalObservations:
      'Higher day-to-day strain was noted. Additional check-in, support availability, and safety context were reviewed during the consultation.',
    carePlan:
      'Arrange a closer follow-up, reinforce support planning, and review whether further escalation or urgent review is required.',
    appointmentOutcome: 'urgent_review_needed',
    careStatus: 'high_attention',
    followUpTaskType: 'check_in',
  },
  medication_follow_up: {
    presentingConcern: 'Medication and symptom response follow-up.',
    clinicalObservations:
      'Medication response, tolerance, adherence, sleep, and day-to-day functioning were reviewed in today\'s consultation.',
    carePlan:
      'Monitor adherence, review symptom response, and reassess side effects or functional impact at the next follow-up.',
    appointmentOutcome: 'requires_follow_up',
    careStatus: 'ongoing_care',
    followUpTaskType: 'medication_review',
  },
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

function getTimelineSourceBadgeClass(kind: DoctorConsultationDetail['timeline'][number]['kind']): string {
  switch (kind) {
    case 'consultation_note':
    case 'follow_up':
      return styles.timelineSourceDoctor;
    case 'chat':
      return styles.timelineSourceAssistant;
    case 'assessment':
      return styles.timelineSourcePatient;
    case 'appointment':
      return styles.timelineSourceSystem;
    default:
      return styles.timelineSourceBadge;
  }
}

function toDateTimeLocalValue(dateString: string | null): string {
  if (!dateString) {
    return '';
  }

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return offsetDate.toISOString().slice(0, 16);
}

function toIsoDateTime(value: string): string | null {
  if (!value.trim()) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

function formatCareStatusLabel(status: DoctorCareStatus | null): string {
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
      return 'Not set';
  }
}

function formatOutcomeLabel(outcome: DoctorAppointmentOutcome | null): string {
  switch (outcome) {
    case 'routine_follow_up':
      return 'Routine follow-up';
    case 'requires_follow_up':
      return 'Requires follow-up';
    case 'referred_out':
      return 'Referred out';
    case 'self_help_plan_given':
      return 'Self-help plan given';
    case 'urgent_review_needed':
      return 'Urgent review needed';
    default:
      return 'Not set';
  }
}

function formatTaskTypeLabel(taskType: DoctorFollowUpTaskType): string {
  switch (taskType) {
    case 'check_in':
      return 'Check-in';
    case 'medication_review':
      return 'Medication review';
    case 'reassess_sleep':
      return 'Reassess sleep';
    case 'follow_up_visit':
      return 'Follow-up visit';
    case 'care_plan_review':
      return 'Care plan review';
    case 'custom':
      return 'Custom';
    default:
      return 'Follow-up';
  }
}

function formatPatientContact(detail: DoctorConsultationDetail): string {
  const parts = [
    detail.appointment.patient_phone_number
      ? `Phone ${detail.appointment.patient_phone_number}`
      : 'Phone unavailable',
    detail.appointment.patient_email ?? 'Email unavailable',
  ];

  return parts.join(' • ');
}

function formatPatientDemographics(detail: DoctorConsultationDetail): string {
  const parts = [
    detail.appointment.patient_age !== null
      ? `${detail.appointment.patient_age} years`
      : 'Age unavailable',
    detail.appointment.patient_gender ?? 'Gender unavailable',
  ];

  return parts.join(' • ');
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
  const [presentingConcern, setPresentingConcern] = useState('');
  const [clinicalObservations, setClinicalObservations] = useState('');
  const [carePlan, setCarePlan] = useState('');
  const [followUpAt, setFollowUpAt] = useState('');
  const [appointmentOutcome, setAppointmentOutcome] =
    useState<DoctorAppointmentOutcome | ''>('');
  const [careStatus, setCareStatus] = useState<DoctorCareStatus>('ongoing_care');
  const [careStatusNote, setCareStatusNote] = useState('');
  const [nextReviewDueAt, setNextReviewDueAt] = useState('');
  const [followUpTaskTitle, setFollowUpTaskTitle] = useState('');
  const [followUpTaskNotes, setFollowUpTaskNotes] = useState('');
  const [followUpTaskType, setFollowUpTaskType] =
    useState<DoctorFollowUpTaskType>('follow_up_visit');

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

        const activeFollowUpTask =
          data.follow_up_tasks.find((task) => task.status === 'open') ?? data.follow_up_tasks[0];

        setDetail(data);
        setStatus(data.appointment.status);
        setNoteText(data.note?.note_text ?? '');
        setPrescriptionText(data.note?.prescription_text ?? '');
        setFollowUpPlan(data.note?.follow_up_plan ?? '');
        setPresentingConcern(data.note?.presenting_concern ?? '');
        setClinicalObservations(data.note?.clinical_observations ?? '');
        setCarePlan(data.note?.care_plan ?? '');
        setFollowUpAt(toDateTimeLocalValue(data.note?.follow_up_at ?? null));
        setAppointmentOutcome(data.note?.appointment_outcome ?? '');
        setCareStatus(data.care_status?.status ?? 'ongoing_care');
        setCareStatusNote(data.care_status?.notes ?? '');
        setNextReviewDueAt(toDateTimeLocalValue(data.care_status?.next_review_due_at ?? null));
        setFollowUpTaskTitle(activeFollowUpTask?.title ?? '');
        setFollowUpTaskNotes(activeFollowUpTask?.notes ?? '');
        setFollowUpTaskType(activeFollowUpTask?.task_type ?? 'follow_up_visit');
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

  function applyTemplate(templateKey: keyof typeof NOTE_TEMPLATES) {
    const template = NOTE_TEMPLATES[templateKey];
    setPresentingConcern(template.presentingConcern);
    setClinicalObservations(template.clinicalObservations);
    setCarePlan(template.carePlan);
    setAppointmentOutcome(template.appointmentOutcome);
    setCareStatus(template.careStatus);
    setFollowUpTaskType(template.followUpTaskType);
  }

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
          presenting_concern: presentingConcern,
          clinical_observations: clinicalObservations,
          care_plan: carePlan,
          follow_up_at: toIsoDateTime(followUpAt),
          appointment_outcome: appointmentOutcome || null,
          care_status: careStatus,
          care_status_note: careStatusNote,
          next_review_due_at: toIsoDateTime(nextReviewDueAt),
          follow_up_task_title: followUpTaskTitle,
          follow_up_task_notes: followUpTaskNotes,
          follow_up_task_type: followUpTaskType,
          follow_up_task_status: 'open',
        }),
      });

      const data = (await response.json()) as DoctorConsultationResponse;

      if (!response.ok || 'error' in data) {
        throw new Error('error' in data ? data.error : 'Failed to save consultation.');
      }

      setDetail(data);
      setStatus(data.appointment.status);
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
            <h1 className={styles.title}>Consultation workflow</h1>
            <p className={styles.body}>
              Review the patient brief, document the visit, and leave the next follow-up clearly
              staged for later.
            </p>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading consultation</h2>
            <p className={styles.sectionBody}>Pulling together patient context and workflow data.</p>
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
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Care status</p>
                <p className={styles.summaryValue}>
                  {formatCareStatusLabel(detail.care_status?.status ?? null)}
                </p>
              </article>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Doctor brief</p>
                  <h2 className={styles.sectionTitle}>Patient context and risk</h2>
                </div>
              </div>
              <div className={styles.detailListCompact}>
                <div className={styles.detailRowCompact}>
                  <span className={styles.detailLabel}>Assessment summary</span>
                  <span className={styles.detailValue}>
                    {detail.doctor_brief.summary ??
                      'No completed assessment summary is available for this patient yet.'}
                  </span>
                </div>
                {detail.doctor_brief.since_last_visit ? (
                  <div className={styles.detailRowCompact}>
                    <span className={styles.detailLabel}>Since last visit</span>
                    <span className={styles.detailValue}>{detail.doctor_brief.since_last_visit}</span>
                  </div>
                ) : null}
                <div className={styles.detailRowCompact}>
                  <span className={styles.detailLabel}>Contact</span>
                  <span className={styles.detailValue}>{formatPatientContact(detail)}</span>
                </div>
                <div className={styles.detailRowCompact}>
                  <span className={styles.detailLabel}>Profile</span>
                  <span className={styles.detailValue}>{formatPatientDemographics(detail)}</span>
                </div>
                <div className={styles.detailRowCompact}>
                  <span className={styles.detailLabel}>Latest chat signal</span>
                  <span className={styles.detailValue}>
                    {detail.doctor_brief.latest_chat_severity
                      ? `${detail.doctor_brief.latest_chat_severity}${
                          detail.doctor_brief.latest_chat_escalation ? ' • escalation suggested' : ''
                        }`
                      : 'No recent Saheli signal available'}
                  </span>
                </div>
                <div className={styles.detailRowCompact}>
                  <span className={styles.detailLabel}>Booking note</span>
                  <span className={styles.detailValue}>
                    {detail.appointment.booking_notes?.trim() || 'No booking note was added.'}
                  </span>
                </div>
              </div>
              {detail.doctor_brief.risk_flags.length > 0 ? (
                <div className={styles.tagRow}>
                  {detail.doctor_brief.risk_flags.map((flag) => (
                    <span key={flag} className={`${styles.tag} ${styles.warningTag}`}>
                      {flag}
                    </span>
                  ))}
                </div>
              ) : null}
              {detail.doctor_brief.snapshot_points.length > 0 ? (
                <div className={styles.tagRow}>
                  {detail.doctor_brief.snapshot_points.map((point) => (
                    <span key={point} className={styles.tag}>
                      {point}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>

            <section className={styles.twoColumnGrid}>
              <article className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Timeline</p>
                    <h2 className={styles.sectionTitle}>Recent patient journey</h2>
                  </div>
                </div>
                <div className={styles.compactList}>
                  {detail.timeline.length > 0 ? (
                    detail.timeline.map((event) => (
                      <article key={event.id} className={styles.compactListItemStatic}>
                        <div className={styles.timelineItemContent}>
                          {event.source ? (
                            <span
                              className={`${styles.timelineSourceBadge} ${getTimelineSourceBadgeClass(event.kind)}`}
                            >
                              {event.source}
                            </span>
                          ) : null}
                          <div className={styles.timelineItemHeader}>
                            <p className={styles.itemTitle}>{event.title}</p>
                          </div>
                          <p className={styles.itemMeta}>{formatDateTime(event.timestamp)}</p>
                          {event.meta ? <p className={styles.itemBody}>{event.meta}</p> : null}
                        </div>
                      </article>
                    ))
                  ) : (
                    <article className={styles.itemCard}>
                      <p className={styles.itemTitle}>No timeline events available</p>
                    </article>
                  )}
                </div>
              </article>

              <article className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>History</p>
                    <h2 className={styles.sectionTitle}>Prescription and plan history</h2>
                  </div>
                </div>
                <div className={styles.compactList}>
                  {detail.prescription_history.length > 0 ? (
                    detail.prescription_history.map((entry) => (
                      <article key={`${entry.appointment_id}-${entry.updated_at}`} className={styles.compactListItemStatic}>
                        <div>
                          <p className={styles.itemTitle}>
                            {entry.prescription_text?.trim() || entry.care_plan?.trim() || 'Care plan update'}
                          </p>
                          <p className={styles.itemMeta}>
                            {formatDateTime(entry.starts_at)} • Updated {formatDateTime(entry.updated_at)}
                          </p>
                        </div>
                      </article>
                    ))
                  ) : (
                    <article className={styles.itemCard}>
                      <p className={styles.itemTitle}>No prescription history yet</p>
                      <p className={styles.itemMeta}>
                        Structured prescriptions and plans will accumulate here across visits.
                      </p>
                    </article>
                  )}
                </div>
              </article>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Clinical workflow</p>
                  <h2 className={styles.sectionTitle}>Status, notes, and follow-up</h2>
                </div>
              </div>

              {!detail.notes_available ? (
                <section className={styles.infoCard}>
                  <h2 className={styles.sectionTitle}>Notes unavailable</h2>
                  <p className={styles.sectionBody}>
                    Consultation status can still be updated, but notes are unavailable until the
                    `doctor_consultation_notes` table exists in Supabase.
                  </p>
                </section>
              ) : null}

              {showSuccessState ? (
                <section className={`${styles.infoCard} ${styles.successCard}`}>
                  <h2 className={styles.sectionTitle}>Consultation saved</h2>
                  <p className={styles.sectionBody}>
                    The structured note, care status, and follow-up workflow were saved successfully.
                  </p>
                  <div className={styles.detailListCompact}>
                    <div className={styles.detailRowCompact}>
                      <span className={styles.detailLabel}>Saved status</span>
                      <span className={styles.detailValue}>{detail.appointment.status}</span>
                    </div>
                    <div className={styles.detailRowCompact}>
                      <span className={styles.detailLabel}>Care status</span>
                      <span className={styles.detailValue}>
                        {formatCareStatusLabel(detail.care_status?.status ?? null)}
                      </span>
                    </div>
                    <div className={styles.detailRowCompact}>
                      <span className={styles.detailLabel}>Outcome</span>
                      <span className={styles.detailValue}>
                        {formatOutcomeLabel(detail.note?.appointment_outcome ?? null)}
                      </span>
                    </div>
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
                  <div className={styles.toolbarRow}>
                    <label className={styles.toolbarField}>
                      <span className={styles.inputLabel}>Consultation status</span>
                      <select className={styles.input} value={status} onChange={(event) => setStatus(event.target.value)}>
                        <option value="requested">Requested</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="no_show">No show</option>
                      </select>
                    </label>
                    <label className={styles.toolbarField}>
                      <span className={styles.inputLabel}>Care status</span>
                      <select
                        className={styles.input}
                        value={careStatus}
                        onChange={(event) => setCareStatus(event.target.value as DoctorCareStatus)}
                      >
                        <option value="new_patient">New patient</option>
                        <option value="ongoing_care">Ongoing care</option>
                        <option value="high_attention">High attention</option>
                        <option value="awaiting_response">Awaiting response</option>
                        <option value="completed_care">Completed care</option>
                      </select>
                    </label>
                    <label className={styles.toolbarField}>
                      <span className={styles.inputLabel}>Appointment outcome</span>
                      <select
                        className={styles.input}
                        value={appointmentOutcome}
                        onChange={(event) =>
                          setAppointmentOutcome(event.target.value as DoctorAppointmentOutcome | '')
                        }
                        disabled={!detail.notes_available}
                      >
                        <option value="">Not set</option>
                        <option value="routine_follow_up">Routine follow-up</option>
                        <option value="requires_follow_up">Requires follow-up</option>
                        <option value="referred_out">Referred out</option>
                        <option value="self_help_plan_given">Self-help plan given</option>
                        <option value="urgent_review_needed">Urgent review needed</option>
                      </select>
                    </label>
                  </div>

                  <div className={styles.inlineActions}>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={() => applyTemplate('progress_review')}
                    >
                      Progress review
                    </button>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={() => applyTemplate('high_attention')}
                    >
                      High attention
                    </button>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={() => applyTemplate('medication_follow_up')}
                    >
                      Medication follow-up
                    </button>
                  </div>

                  <div className={styles.twoColumnGrid}>
                    <div className={styles.formStack}>
                      <textarea
                        className={styles.textarea}
                        value={presentingConcern}
                        onChange={(event) => setPresentingConcern(event.target.value)}
                        placeholder="Presenting concern"
                        disabled={!detail.notes_available}
                      />
                      <textarea
                        className={styles.textarea}
                        value={clinicalObservations}
                        onChange={(event) => setClinicalObservations(event.target.value)}
                        placeholder="Clinical observations"
                        disabled={!detail.notes_available}
                      />
                      <textarea
                        className={styles.textarea}
                        value={noteText}
                        onChange={(event) => setNoteText(event.target.value)}
                        placeholder="Additional consultation notes"
                        disabled={!detail.notes_available}
                      />
                      <textarea
                        className={styles.textarea}
                        value={prescriptionText}
                        onChange={(event) => setPrescriptionText(event.target.value)}
                        placeholder="Prescriptions or medications"
                        disabled={!detail.notes_available}
                      />
                    </div>

                    <div className={styles.formStack}>
                      <textarea
                        className={styles.textarea}
                        value={carePlan}
                        onChange={(event) => setCarePlan(event.target.value)}
                        placeholder="Care plan"
                        disabled={!detail.notes_available}
                      />
                      <textarea
                        className={styles.textarea}
                        value={followUpPlan}
                        onChange={(event) => setFollowUpPlan(event.target.value)}
                        placeholder="Follow-up plan"
                        disabled={!detail.notes_available}
                      />
                      <textarea
                        className={styles.textarea}
                        value={careStatusNote}
                        onChange={(event) => setCareStatusNote(event.target.value)}
                        placeholder="Internal care-status note"
                      />
                    </div>
                  </div>

                  <div className={styles.toolbarRow}>
                    <label className={styles.toolbarField}>
                      <span className={styles.inputLabel}>Follow-up due</span>
                      <input
                        className={styles.input}
                        type="datetime-local"
                        value={followUpAt}
                        onChange={(event) => setFollowUpAt(event.target.value)}
                        disabled={!detail.notes_available}
                      />
                    </label>
                    <label className={styles.toolbarField}>
                      <span className={styles.inputLabel}>Next review due</span>
                      <input
                        className={styles.input}
                        type="datetime-local"
                        value={nextReviewDueAt}
                        onChange={(event) => setNextReviewDueAt(event.target.value)}
                      />
                    </label>
                    <label className={styles.toolbarField}>
                      <span className={styles.inputLabel}>Follow-up task type</span>
                      <select
                        className={styles.input}
                        value={followUpTaskType}
                        onChange={(event) =>
                          setFollowUpTaskType(event.target.value as DoctorFollowUpTaskType)
                        }
                      >
                        <option value="check_in">Check-in</option>
                        <option value="medication_review">Medication review</option>
                        <option value="reassess_sleep">Reassess sleep</option>
                        <option value="follow_up_visit">Follow-up visit</option>
                        <option value="care_plan_review">Care plan review</option>
                        <option value="custom">Custom</option>
                      </select>
                    </label>
                  </div>

                  <div className={styles.twoColumnGrid}>
                    <input
                      className={styles.input}
                      value={followUpTaskTitle}
                      onChange={(event) => setFollowUpTaskTitle(event.target.value)}
                      placeholder="Follow-up task title"
                    />
                    <textarea
                      className={styles.textarea}
                      value={followUpTaskNotes}
                      onChange={(event) => setFollowUpTaskNotes(event.target.value)}
                      placeholder="Follow-up task note"
                    />
                  </div>

                  <div className={styles.inlineActions}>
                    <button className={styles.primaryButton} type="submit" disabled={saving}>
                      {saving ? 'Saving...' : saveState === 'saved' ? 'Saved' : 'Save consultation'}
                    </button>
                  </div>
                </form>
              )}
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Task tracker</p>
                  <h2 className={styles.sectionTitle}>Open and completed follow-ups</h2>
                </div>
              </div>
              <div className={styles.compactList}>
                {detail.follow_up_tasks.length > 0 ? (
                  detail.follow_up_tasks.map((task) => (
                    <article key={task.id} className={styles.compactListItemStatic}>
                      <div>
                        <p className={styles.itemTitle}>{task.title}</p>
                        <p className={styles.itemMeta}>
                          {formatTaskTypeLabel(task.task_type)} • {task.status} • Due{' '}
                          {formatDateTime(task.due_at)}
                        </p>
                        {task.notes?.trim() ? (
                          <p className={styles.itemMeta}>{task.notes}</p>
                        ) : null}
                      </div>
                    </article>
                  ))
                ) : (
                  <article className={styles.itemCard}>
                    <p className={styles.itemTitle}>No follow-up tasks yet</p>
                    <p className={styles.itemMeta}>
                      Scheduling a follow-up due date will create a task for this patient.
                    </p>
                  </article>
                )}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
