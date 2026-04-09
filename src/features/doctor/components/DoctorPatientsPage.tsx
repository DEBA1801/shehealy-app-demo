'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import { DoctorPortalLoadingState } from '@/src/features/doctor/components/DoctorPortalStates';
import type { DoctorAssignedPatient } from '@/src/features/doctor/lib/doctorPortal';
import {
  clientAuthedFetchJson,
  getClientAccessToken,
} from '@/src/shared/lib/clientSession';

type DoctorPatientsResponse = { patients: DoctorAssignedPatient[] } | { error: string };

type SortBy = 'last_contact' | 'follow_up_due' | 'assessment' | 'urgency';
type QuickFilter = 'all' | 'needs_review' | 'due_follow_up' | 'high_attention' | 'awaiting_response';
type PatientSectionId = 'needs_attention' | 'awaiting_response' | 'active_care' | 'completed_care';

type PatientSection = {
  id: PatientSectionId;
  title: string;
  description: string;
  emptyTitle: string;
  emptyBody: string;
  patients: DoctorAssignedPatient[];
};

const SECTION_CONFIG: Array<Omit<PatientSection, 'patients'>> = [
  {
    id: 'needs_attention',
    title: 'Needs attention',
    description: 'Review overdue follow-ups, escalations, and patients who should be looked at first.',
    emptyTitle: 'No patients need immediate attention',
    emptyBody: 'High-attention cases, overdue reviews, and recent escalations will appear here.',
  },
  {
    id: 'awaiting_response',
    title: 'Awaiting response',
    description: 'Patients who are waiting on the next doctor touchpoint or update.',
    emptyTitle: 'Nobody is waiting on a response',
    emptyBody: 'Patients marked as awaiting response will appear here.',
  },
  {
    id: 'active_care',
    title: 'Active care',
    description: 'Patients currently in care who do not need urgent review right now.',
    emptyTitle: 'No active care patients match these filters',
    emptyBody: 'New and ongoing care patients will appear here when they match the current view.',
  },
  {
    id: 'completed_care',
    title: 'Completed care',
    description: 'Patients whose current care cycle is complete.',
    emptyTitle: 'No completed care patients match these filters',
    emptyBody: 'Completed care patients will appear here when available.',
  },
];

const DEFAULT_COLLAPSED_SECTION_IDS: PatientSectionId[] = ['completed_care'];

function isQuickFilter(value: string | null): value is QuickFilter {
  return (
    value === 'all' ||
    value === 'needs_review' ||
    value === 'due_follow_up' ||
    value === 'high_attention' ||
    value === 'awaiting_response'
  );
}

function isSortBy(value: string | null): value is SortBy {
  return (
    value === 'last_contact' ||
    value === 'follow_up_due' ||
    value === 'assessment' ||
    value === 'urgency'
  );
}

function getInitialQuickFilter(searchParams: { get: (key: string) => string | null }): QuickFilter {
  const value = searchParams.get('filter');
  return isQuickFilter(value) ? value : 'all';
}

function getInitialSortBy(searchParams: { get: (key: string) => string | null }): SortBy {
  const value = searchParams.get('sort');
  return isSortBy(value) ? value : 'urgency';
}

function getTimestamp(dateString: string | null): number {
  if (!dateString) {
    return 0;
  }

  const date = new Date(dateString);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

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

function isReviewDue(patient: DoctorAssignedPatient): boolean {
  return (
    patient.care_status === 'high_attention' ||
    (patient.next_review_due_at ? getTimestamp(patient.next_review_due_at) <= Date.now() : false)
  );
}

function needsAttention(patient: DoctorAssignedPatient): boolean {
  return (
    patient.care_status === 'high_attention' ||
    patient.latest_chat_escalation ||
    patient.latest_chat_severity === 'high' ||
    patient.latest_chat_severity === 'medium' ||
    isReviewDue(patient) ||
    patient.due_follow_up_count > 0
  );
}

function urgencyScore(patient: DoctorAssignedPatient): number {
  return (
    (patient.care_status === 'high_attention' ? 4 : 0) +
    (patient.latest_chat_escalation ? 3 : 0) +
    Math.min(patient.due_follow_up_count, 2) +
    (patient.latest_chat_severity === 'high' ? 2 : patient.latest_chat_severity === 'medium' ? 1 : 0) +
    (isReviewDue(patient) ? 1 : 0)
  );
}

function matchesQuickFilter(patient: DoctorAssignedPatient, filter: QuickFilter): boolean {
  switch (filter) {
    case 'needs_review':
      return isReviewDue(patient);
    case 'due_follow_up':
      return patient.due_follow_up_count > 0;
    case 'high_attention':
      return patient.care_status === 'high_attention';
    case 'awaiting_response':
      return patient.care_status === 'awaiting_response';
    default:
      return true;
  }
}

function matchesSearch(patient: DoctorAssignedPatient, searchQuery: string): boolean {
  if (!searchQuery.trim()) {
    return true;
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const haystack = [
    patient.patient_name,
    patient.patient_email,
    patient.patient_phone_number,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(normalizedQuery);
}

function sortPatients(patients: DoctorAssignedPatient[], sortBy: SortBy): DoctorAssignedPatient[] {
  const next = [...patients];

  next.sort((left, right) => {
    if (sortBy === 'follow_up_due') {
      return right.due_follow_up_count - left.due_follow_up_count;
    }

    if (sortBy === 'assessment') {
      return getTimestamp(right.latest_assessment_at) - getTimestamp(left.latest_assessment_at);
    }

    if (sortBy === 'last_contact') {
      return getTimestamp(right.last_contact_at) - getTimestamp(left.last_contact_at);
    }

    return urgencyScore(right) - urgencyScore(left);
  });

  return next;
}

function getPatientSectionId(patient: DoctorAssignedPatient): PatientSectionId {
  if (needsAttention(patient)) {
    return 'needs_attention';
  }

  if (patient.care_status === 'awaiting_response') {
    return 'awaiting_response';
  }

  if (patient.care_status === 'completed_care') {
    return 'completed_care';
  }

  return 'active_care';
}

function getPatientSummary(patient: DoctorAssignedPatient): string {
  return (
    patient.doctor_brief.summary ??
    patient.latest_assessment_summary ??
    'No completed assessment summary is available yet for this patient.'
  );
}

function getCareStatusBadgeClass(status: DoctorAssignedPatient['care_status']): string {
  if (status === 'high_attention') {
    return styles.statusNeedsChanges;
  }

  if (status === 'completed_care') {
    return styles.statusApproved;
  }

  return styles.statusPending;
}

export default function DoctorPatientsPage() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [patients, setPatients] = useState<DoctorAssignedPatient[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>(() => getInitialQuickFilter(searchParams));
  const [sortBy, setSortBy] = useState<SortBy>(() => getInitialSortBy(searchParams));
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<PatientSectionId[]>(
    DEFAULT_COLLAPSED_SECTION_IDS
  );
  const [expandedPatientIds, setExpandedPatientIds] = useState<string[]>([]);
  const [updatingPatientId, setUpdatingPatientId] = useState<string | null>(null);

  useEffect(() => {
    const nextQuickFilter = searchParams.get('filter');
    const nextSortBy = searchParams.get('sort');

    if (isQuickFilter(nextQuickFilter)) {
      setQuickFilter(nextQuickFilter);
    } else {
      setQuickFilter('all');
    }

    if (isSortBy(nextSortBy)) {
      setSortBy(nextSortBy);
    } else {
      setSortBy('urgency');
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;

    async function loadPatients() {
      setLoading(true);
      setError(null);

      try {
        const data = (await clientAuthedFetchJson(
          '/api/doctor/patients',
          {
            onMissingSession: () => {
              window.location.href = '/auth?type=doctor&next=%2Fdoctor%2Fpatients';
            },
            defaultErrorMessage: 'Failed to load assigned patients.',
          }
        )) as { patients: DoctorAssignedPatient[] };

        if (!active) {
          return;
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

  const summary = useMemo(
    () => ({
      needsAttentionCount: patients.filter((patient) => needsAttention(patient)).length,
      dueFollowUpCount: patients.reduce(
        (count, patient) => count + patient.due_follow_up_count,
        0
      ),
      awaitingResponseCount: patients.filter(
        (patient) => patient.care_status === 'awaiting_response'
      ).length,
      totalAssignedCount: patients.length,
    }),
    [patients]
  );

  const patientSections = useMemo(() => {
    const filteredPatients = sortPatients(
      patients.filter(
        (patient) =>
          matchesQuickFilter(patient, quickFilter) && matchesSearch(patient, searchQuery)
      ),
      sortBy
    );

    const groupedPatients = new Map<PatientSectionId, DoctorAssignedPatient[]>(
      SECTION_CONFIG.map((section) => [section.id, []])
    );

    filteredPatients.forEach((patient) => {
      const sectionId = getPatientSectionId(patient);
      groupedPatients.get(sectionId)?.push(patient);
    });

    return SECTION_CONFIG.map((section) => ({
      ...section,
      patients: groupedPatients.get(section.id) ?? [],
    }));
  }, [patients, quickFilter, searchQuery, sortBy]);

  const visiblePatientCount = useMemo(
    () => patientSections.reduce((count, section) => count + section.patients.length, 0),
    [patientSections]
  );

  const hasActiveFilters = searchQuery.trim().length > 0 || quickFilter !== 'all' || sortBy !== 'urgency';

  function toggleSection(sectionId: PatientSectionId) {
    setCollapsedSectionIds((current) =>
      current.includes(sectionId)
        ? current.filter((entry) => entry !== sectionId)
        : [...current, sectionId]
    );
  }

  function togglePatientExpansion(patientUserId: string) {
    setExpandedPatientIds((current) =>
      current.includes(patientUserId)
        ? current.filter((entry) => entry !== patientUserId)
        : [...current, patientUserId]
    );
  }

  function resetFilters() {
    setSearchQuery('');
    setQuickFilter('all');
    setSortBy('urgency');
  }

  async function markPatientReviewed(patient: DoctorAssignedPatient) {
    setUpdatingPatientId(patient.patient_user_id);
    setError(null);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        window.location.href = '/auth?type=doctor&next=%2Fdoctor%2Fpatients';
        return;
      }

      const response = await fetch('/api/doctor/patients', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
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
        <section className={`${styles.hero} ${styles.dashboardHero}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Patients</p>
            <div className={styles.heroHeader}>
              <div className={styles.heroTitleBlock}>
                <h1 className={`${styles.title} ${styles.dashboardTitle}`}>Patient roster</h1>
                <p className={`${styles.body} ${styles.dashboardBody}`}>
                  Triage who needs attention first, see why they are in the queue, and
                  jump into the next action without scanning through a long card list.
                </p>
              </div>
              <div className={styles.dashboardActions}>
                <Link className={styles.secondaryAction} href="/doctor/appointments">
                  Open appointments
                </Link>
              </div>
            </div>
          </div>
        </section>

        {loading ? (
          <DoctorPortalLoadingState
            title="Loading patients"
            body="Pulling together your assigned patients."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Patients issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            <section className={styles.utilityBand}>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Needs attention</span>
                <span className={styles.utilityValue}>{summary.needsAttentionCount}</span>
                <p className={styles.utilityMeta}>
                  High-attention patients, escalations, or overdue reviews.
                </p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Due follow-ups</span>
                <span className={styles.utilityValue}>{summary.dueFollowUpCount}</span>
                <p className={styles.utilityMeta}>Open follow-up tasks that are already due.</p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Awaiting response</span>
                <span className={styles.utilityValue}>{summary.awaitingResponseCount}</span>
                <p className={styles.utilityMeta}>Patients waiting for the next doctor touchpoint.</p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Total assigned</span>
                <span className={styles.utilityValue}>{summary.totalAssignedCount}</span>
                <p className={styles.utilityMeta}>All patients currently assigned to your care.</p>
              </article>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Care roster</p>
                  <h2 className={styles.sectionTitle}>Organized by workflow priority</h2>
                  <p className={styles.sectionBody}>
                    Search the roster, narrow the list with quick filters, and expand only
                    the patient context you need.
                  </p>
                </div>
              </div>

              <div className={styles.rosterControls}>
                <label className={styles.rosterSearchField}>
                  <span className={styles.inputLabel}>Search patients</span>
                  <input
                    className={styles.input}
                    type="search"
                    placeholder="Search by patient name, email, or phone"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </label>

                <div className={styles.toolbarField}>
                  <span className={styles.inputLabel}>Quick filters</span>
                  <div className={styles.filterChipRow}>
                    {(
                      [
                        ['all', 'All'],
                        ['needs_review', 'Needs review'],
                        ['due_follow_up', 'Due follow-up'],
                        ['high_attention', 'High attention'],
                        ['awaiting_response', 'Awaiting response'],
                      ] as Array<[QuickFilter, string]>
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={`${styles.filterChip} ${
                          quickFilter === value ? styles.filterChipActive : ''
                        }`.trim()}
                        onClick={() => setQuickFilter(value)}
                        aria-pressed={quickFilter === value}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.rosterToolbarRow}>
                  <label className={styles.toolbarField}>
                    <span className={styles.inputLabel}>Sort by</span>
                    <select
                      className={styles.input}
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value as SortBy)}
                    >
                      <option value="urgency">Urgency</option>
                      <option value="last_contact">Last contact</option>
                      <option value="follow_up_due">Follow-up due</option>
                      <option value="assessment">Latest assessment</option>
                    </select>
                  </label>

                  <div className={styles.rosterResults}>
                    <p className={styles.utilityMeta}>
                      Showing {visiblePatientCount} of {patients.length} assigned patient
                      {patients.length === 1 ? '' : 's'}.
                    </p>
                    {hasActiveFilters ? (
                      <button
                        className={styles.secondaryButton}
                        type="button"
                        onClick={resetFilters}
                      >
                        Reset filters
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              {visiblePatientCount === 0 ? (
                <article className={styles.emptyWorkflowItem}>
                  <p className={styles.itemTitle}>No patients match this view</p>
                  <p className={styles.itemMeta}>
                    Try broadening your search or clearing the active filters to see more of
                    your roster.
                  </p>
                </article>
              ) : (
                <div className={styles.rosterSectionStack}>
                  {patientSections.map((section) => {
                    const isCollapsed = collapsedSectionIds.includes(section.id);

                    return (
                      <section key={section.id} className={styles.rosterSection}>
                        <div className={styles.rosterSectionHeader}>
                          <div className={styles.rosterSectionCopy}>
                            <div className={styles.rosterSectionTitleRow}>
                              <h3 className={styles.sectionTitle}>{section.title}</h3>
                              <span className={styles.rosterSectionCount}>
                                {section.patients.length}
                              </span>
                            </div>
                            <p className={styles.sectionBody}>{section.description}</p>
                          </div>
                          <button
                            type="button"
                            className={styles.sectionToggle}
                            onClick={() => toggleSection(section.id)}
                            aria-expanded={!isCollapsed}
                            aria-controls={`patient-section-${section.id}`}
                          >
                            {isCollapsed ? 'Show section' : 'Hide section'}
                          </button>
                        </div>

                        {!isCollapsed ? (
                          <div
                            id={`patient-section-${section.id}`}
                            className={styles.rosterList}
                          >
                            {section.patients.length > 0 ? (
                              section.patients.map((patient) => {
                                const isExpanded = expandedPatientIds.includes(
                                  patient.patient_user_id
                                );
                                const patientSummary = getPatientSummary(patient);
                                const patientDetailsId = `patient-details-${patient.patient_user_id}`;

                                return (
                                  <article
                                    key={patient.patient_user_id}
                                    className={`${styles.patientRow} ${
                                      isExpanded ? styles.patientRowExpanded : ''
                                    }`.trim()}
                                  >
                                    <div className={styles.patientRowTop}>
                                      <div className={styles.patientIdentityBlock}>
                                        <div className={styles.patientIdentityHeader}>
                                          <div>
                                            <h4 className={styles.itemTitle}>
                                              {patient.patient_name}
                                            </h4>
                                            <p className={styles.patientSubline}>
                                              {formatPatientDemographics(patient)} • Last
                                              contact {formatDateTime(patient.last_contact_at)}
                                            </p>
                                          </div>
                                          <div className={styles.tagRow}>
                                            <span
                                              className={`${styles.statusBadge} ${getCareStatusBadgeClass(
                                                patient.care_status
                                              )}`.trim()}
                                            >
                                              {formatCareStatusLabel(patient.care_status)}
                                            </span>
                                            {patient.due_follow_up_count > 0 ? (
                                              <span
                                                className={`${styles.statusBadge} ${styles.statusNeedsChanges}`}
                                              >
                                                {patient.due_follow_up_count} due
                                              </span>
                                            ) : null}
                                            {isReviewDue(patient) ? (
                                              <span className={`${styles.tag} ${styles.warningTag}`}>
                                                Review due
                                              </span>
                                            ) : null}
                                            {patient.latest_chat_escalation ? (
                                              <span className={`${styles.tag} ${styles.warningTag}`}>
                                                Saheli escalation
                                              </span>
                                            ) : null}
                                            {patient.latest_chat_severity ? (
                                              <span className={styles.tag}>
                                                Risk: {patient.latest_chat_severity}
                                              </span>
                                            ) : null}
                                          </div>
                                        </div>

                                        <p className={styles.patientSummary}>{patientSummary}</p>
                                      </div>

                                      <div className={styles.patientActionGroup}>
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

                                        <button
                                          type="button"
                                          className={`${styles.expandButton} ${
                                            isExpanded ? styles.expandButtonActive : ''
                                          }`.trim()}
                                          onClick={() =>
                                            togglePatientExpansion(patient.patient_user_id)
                                          }
                                          aria-expanded={isExpanded}
                                          aria-controls={patientDetailsId}
                                        >
                                          {isExpanded ? 'Hide details' : 'Show details'}
                                        </button>
                                      </div>
                                    </div>

                                    {isExpanded ? (
                                      <div
                                        id={patientDetailsId}
                                        className={styles.patientDetailsPanel}
                                      >
                                        <div className={styles.patientDetailsGrid}>
                                          <div className={styles.detailRowCompact}>
                                            <span className={styles.detailLabel}>Doctor brief</span>
                                            <span className={styles.detailValue}>
                                              {patientSummary}
                                            </span>
                                          </div>
                                          {patient.doctor_brief.since_last_visit ? (
                                            <div className={styles.detailRowCompact}>
                                              <span className={styles.detailLabel}>
                                                Since last visit
                                              </span>
                                              <span className={styles.detailValue}>
                                                {patient.doctor_brief.since_last_visit}
                                              </span>
                                            </div>
                                          ) : null}
                                          <div className={styles.detailRowCompact}>
                                            <span className={styles.detailLabel}>Contact</span>
                                            <span className={styles.detailValue}>
                                              {formatPatientContact(patient)}
                                            </span>
                                          </div>
                                          <div className={styles.detailRowCompact}>
                                            <span className={styles.detailLabel}>Workflow</span>
                                            <span className={styles.detailValue}>
                                              {patient.open_follow_up_count} open follow-up
                                              {patient.open_follow_up_count === 1 ? '' : 's'} •
                                              Latest consultation{' '}
                                              {patient.latest_appointment.status}
                                            </span>
                                          </div>
                                          <div className={styles.detailRowCompact}>
                                            <span className={styles.detailLabel}>Assessment</span>
                                            <span className={styles.detailValue}>
                                              Latest activity{' '}
                                              {formatDateTime(patient.latest_assessment_at)}
                                            </span>
                                          </div>
                                          <div className={styles.detailRowCompact}>
                                            <span className={styles.detailLabel}>Review rhythm</span>
                                            <span className={styles.detailValue}>
                                              Last reviewed{' '}
                                              {formatDateTime(patient.last_reviewed_at)} • Next
                                              review due {formatDateTime(patient.next_review_due_at)}
                                            </span>
                                          </div>
                                        </div>

                                        {patient.doctor_brief.risk_flags.length > 0 ? (
                                          <div className={styles.patientDetailsStack}>
                                            <p className={styles.patientDetailsLabel}>
                                              Risk flags
                                            </p>
                                            <div className={styles.tagRow}>
                                              {patient.doctor_brief.risk_flags.map((flag) => (
                                                <span
                                                  key={flag}
                                                  className={`${styles.tag} ${styles.warningTag}`}
                                                >
                                                  {flag}
                                                </span>
                                              ))}
                                            </div>
                                          </div>
                                        ) : null}

                                        {patient.doctor_brief.snapshot_points.length > 0 ? (
                                          <div className={styles.patientDetailsStack}>
                                            <p className={styles.patientDetailsLabel}>
                                              Snapshot points
                                            </p>
                                            <div className={styles.tagRow}>
                                              {patient.doctor_brief.snapshot_points.map((point) => (
                                                <span key={point} className={styles.tag}>
                                                  {point}
                                                </span>
                                              ))}
                                            </div>
                                          </div>
                                        ) : null}

                                        {patient.care_status_note?.trim() ? (
                                          <div className={styles.patientDetailsStack}>
                                            <p className={styles.patientDetailsLabel}>
                                              Care note
                                            </p>
                                            <p className={styles.itemBody}>
                                              {patient.care_status_note}
                                            </p>
                                          </div>
                                        ) : null}
                                      </div>
                                    ) : null}
                                  </article>
                                );
                              })
                            ) : (
                              <article className={styles.emptyWorkflowItem}>
                                <p className={styles.itemTitle}>{section.emptyTitle}</p>
                                <p className={styles.itemMeta}>{section.emptyBody}</p>
                              </article>
                            )}
                          </div>
                        ) : null}
                      </section>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
