'use client';

import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import {
  formatAdminDoctorFee,
  formatAdminDoctorStatus,
  getAdminDoctorDirectoryLabel,
  getAdminDoctorSearchHaystack,
  matchesAdminDoctorView,
  normalizeAdminDoctorView,
  type AdminDoctorRecord,
  type AdminDoctorView,
} from '@/src/features/admin/lib/adminDoctors';
import { useAdminDoctors } from '@/src/features/admin/lib/useAdminDoctors';

const sectionLabels: Record<Exclude<AdminDoctorView, 'all'>, string> = {
  pending: 'Pending review',
  verified: 'Approved',
  rejected: 'Needs changes',
  terminated: 'Terminated',
};

function getDoctorCardTone(doctor: AdminDoctorRecord): string {
  if (doctor.terminated || doctor.verification_status === 'rejected') {
    return styles.doctorCardDanger;
  }

  if (doctor.verification_status === 'verified') {
    return styles.doctorCardSuccess;
  }

  return styles.doctorCardAttention;
}

function getStatusBadgeClassName(doctor: AdminDoctorRecord): string {
  if (doctor.terminated || doctor.verification_status === 'rejected') {
    return styles.badgeDanger;
  }

  if (doctor.verification_status === 'verified') {
    return styles.badgeSuccess;
  }

  return styles.badgeAccent;
}

type DoctorActionDraft = {
  reason: string;
};

export default function AdminDoctorReviewPage() {
  const searchParams = useSearchParams();
  const requestedView = normalizeAdminDoctorView(searchParams.get('view'));

  const [activeView, setActiveView] = useState<AdminDoctorView>(requestedView);
  const [searchQuery, setSearchQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, DoctorActionDraft>>({});
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const { loading, error, doctors, actioningDoctorId, updateVerification, terminateDoctor, restoreDoctor } =
    useAdminDoctors('/admin/doctors');

  useEffect(() => {
    setActiveView(requestedView);
  }, [requestedView]);

  const normalizedQuery = deferredSearchQuery.trim().toLowerCase();
  const filteredDoctors = useMemo(
    () =>
      doctors.filter((doctor) => {
        if (!matchesAdminDoctorView(doctor, activeView)) {
          return false;
        }

        if (!normalizedQuery) {
          return true;
        }

        return getAdminDoctorSearchHaystack(doctor).includes(normalizedQuery);
      }),
    [activeView, doctors, normalizedQuery]
  );

  const totalPendingCount = doctors.filter(
    (doctor) => !doctor.terminated && doctor.verification_status === 'pending'
  ).length;
  const totalVerifiedCount = doctors.filter(
    (doctor) => !doctor.terminated && doctor.verification_status === 'verified'
  ).length;
  const totalRejectedCount = doctors.filter(
    (doctor) => !doctor.terminated && doctor.verification_status === 'rejected'
  ).length;
  const totalTerminatedCount = doctors.filter((doctor) => doctor.terminated).length;
  const liveDirectoryCount = doctors.filter(
    (doctor) =>
      !doctor.terminated &&
      doctor.verification_status === 'verified' &&
      doctor.is_accepting_patients &&
      doctor.readiness.ready_for_directory
  ).length;

  function getDraft(doctorUserId: string): DoctorActionDraft {
    return drafts[doctorUserId] ?? { reason: '' };
  }

  function updateDraft(doctorUserId: string, nextDraft: Partial<DoctorActionDraft>) {
    setDrafts((current) => ({
      ...current,
      [doctorUserId]: {
        ...getDraft(doctorUserId),
        ...nextDraft,
      },
    }));
  }

  async function handleVerificationAction(
    doctor: AdminDoctorRecord,
    verificationStatus: 'pending' | 'verified' | 'rejected'
  ) {
    const reason = getDraft(doctor.user_id).reason.trim();
    await updateVerification(doctor.user_id, verificationStatus, reason || undefined);

    if (verificationStatus !== 'rejected') {
      updateDraft(doctor.user_id, { reason: '' });
    }
  }

  async function handleTerminate(doctor: AdminDoctorRecord) {
    const reason = getDraft(doctor.user_id).reason.trim();
    await terminateDoctor(doctor.user_id, reason);
  }

  async function handleRestore(doctor: AdminDoctorRecord) {
    const reason = getDraft(doctor.user_id).reason.trim();
    await restoreDoctor(doctor.user_id, reason);
  }

  const sections = [
    {
      id: 'pending' as const,
      doctors: filteredDoctors.filter(
        (doctor) => !doctor.terminated && doctor.verification_status === 'pending'
      ),
      description: 'Profiles waiting on an admin verification decision.',
    },
    {
      id: 'verified' as const,
      doctors: filteredDoctors.filter(
        (doctor) => !doctor.terminated && doctor.verification_status === 'verified'
      ),
      description: 'Approved doctors who remain active on the platform.',
    },
    {
      id: 'rejected' as const,
      doctors: filteredDoctors.filter(
        (doctor) => !doctor.terminated && doctor.verification_status === 'rejected'
      ),
      description: 'Profiles that need more information or remediation before approval.',
    },
    {
      id: 'terminated' as const,
      doctors: filteredDoctors.filter((doctor) => doctor.terminated),
      description: 'Doctors whose access has been disabled and can be restored manually.',
    },
  ].filter((section) => (activeView === 'all' ? section.doctors.length > 0 : section.id === activeView));

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Doctor operations</p>
              <h1 className={styles.title}>Manage doctor operations</h1>
              <p className={styles.body}>
                Review access, profile readiness, and provider health from one compact roster.
              </p>
            </div>

            <div className={styles.heroActions}>
              <Link className={styles.secondaryButton} href="/admin">
                Back to command center
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading doctor operations</h2>
            <p className={styles.sectionBody}>Pulling provider roster and workflow metrics.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <p className={styles.noticeTitle}>Admin issue</p>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            <section className={styles.metricsGrid}>
              <article className={styles.metricCard}>
                <p className={styles.metricLabel}>Pending reviews</p>
                <p className={styles.metricValue}>{totalPendingCount}</p>
                <p className={styles.metricMeta}>Providers waiting for an admin decision.</p>
              </article>
              <article className={styles.metricCard}>
                <p className={styles.metricLabel}>Approved doctors</p>
                <p className={styles.metricValue}>{totalVerifiedCount}</p>
                <p className={styles.metricMeta}>Doctors currently verified in the system.</p>
              </article>
              <article className={styles.metricCard}>
                <p className={styles.metricLabel}>Live in directory</p>
                <p className={styles.metricValue}>{liveDirectoryCount}</p>
                <p className={styles.metricMeta}>Verified, accepting, and profile-ready for discovery.</p>
              </article>
              <article className={styles.metricCard}>
                <p className={styles.metricLabel}>Flagged or disabled</p>
                <p className={styles.metricValue}>{totalRejectedCount + totalTerminatedCount}</p>
                <p className={styles.metricMeta}>Rejected profiles plus terminated access states.</p>
              </article>
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Workspace controls</p>
                  <h2 className={styles.sectionTitle}>Filter the roster</h2>
                </div>
                <p className={styles.resultsMeta}>
                  Showing {filteredDoctors.length} of {doctors.length} doctors.
                </p>
              </div>

              <div className={styles.toolbar}>
                <div className={styles.searchCard}>
                  <div className={styles.tabRow}>
                    {[
                      ['all', doctors.length],
                      ['pending', totalPendingCount],
                      ['verified', totalVerifiedCount],
                      ['rejected', totalRejectedCount],
                      ['terminated', totalTerminatedCount],
                    ].map(([value, count]) => (
                      <button
                        key={value}
                        type="button"
                        className={`${styles.tabButton} ${
                          activeView === value ? styles.tabButtonActive : ''
                        }`.trim()}
                        onClick={() => setActiveView(value as AdminDoctorView)}
                      >
                        {value === 'all' ? 'All' : sectionLabels[value as Exclude<AdminDoctorView, 'all'>]}
                        <span className={styles.tabCount}>{count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.searchCard}>
                  <label className={styles.searchLabel} htmlFor="admin-doctor-search">
                    Search the roster
                  </label>
                  <input
                    id="admin-doctor-search"
                    className={styles.searchInput}
                    type="search"
                    placeholder="Search by name, slug, license, or specialization"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </div>
              </div>
            </section>

            {sections.length === 0 ? (
              <section className={styles.panel}>
                <div className={styles.emptyState}>
                  <p className={styles.noticeTitle}>No doctors matched this view</p>
                  <p className={styles.helperText}>
                    Try a different filter or clear your search to bring more of the roster back into view.
                  </p>
                </div>
              </section>
            ) : null}

            {sections.map((section) => (
              <section key={section.id} className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>{sectionLabels[section.id]}</p>
                    <h2 className={styles.sectionTitle}>{sectionLabels[section.id]}</h2>
                    <p className={styles.sectionBody}>{section.description}</p>
                  </div>
                  <p className={styles.resultsMeta}>
                    {section.doctors.length} doctor{section.doctors.length === 1 ? '' : 's'}
                  </p>
                </div>

                <div className={styles.list}>
                  {section.doctors.map((doctor) => {
                    const draft = getDraft(doctor.user_id);
                    const busy = actioningDoctorId === doctor.user_id;

                    return (
                      <article
                        key={doctor.user_id}
                        className={`${styles.doctorCard} ${getDoctorCardTone(doctor)}`.trim()}
                      >
                        <div className={styles.doctorHeader}>
                          <div>
                            <div className={styles.badgeRow}>
                              <span className={getStatusBadgeClassName(doctor)}>
                                {formatAdminDoctorStatus(doctor)}
                              </span>
                              <span className={styles.badgeMuted}>
                                {getAdminDoctorDirectoryLabel(doctor)}
                              </span>
                            </div>
                            <h3 className={styles.doctorName}>{doctor.full_name}</h3>
                            <p className={styles.doctorMeta}>
                              License {doctor.license_number} • @{doctor.slug}
                            </p>
                          </div>
                          <div className={styles.actionRow}>
                            <Link className={styles.ghostButton} href={`/admin/doctors/${doctor.user_id}`}>
                              Open detail
                            </Link>
                          </div>
                        </div>

                        <p className={styles.doctorBody}>
                          {doctor.specialization_names.length > 0
                            ? doctor.specialization_names.join(' • ')
                            : 'No specialization linked yet.'}
                        </p>

                        <div className={styles.detailsGrid}>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Consultation fee</p>
                            <p className={styles.detailValue}>{formatAdminDoctorFee(doctor)}</p>
                          </div>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Available slots</p>
                            <p className={styles.detailValue}>{doctor.performance.available_slots_count}</p>
                          </div>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Assigned patients</p>
                            <p className={styles.detailValue}>{doctor.performance.assigned_patients_count}</p>
                          </div>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Completed consultations</p>
                            <p className={styles.detailValue}>{doctor.performance.completed_appointments_count}</p>
                          </div>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Missing notes</p>
                            <p className={styles.detailValue}>{doctor.performance.notes_missing_count}</p>
                          </div>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Overdue follow-ups</p>
                            <p className={styles.detailValue}>{doctor.performance.overdue_follow_ups_count}</p>
                          </div>
                        </div>

                        <div className={styles.formSection}>
                          <label className={styles.field}>
                            <span className={styles.fieldLabel}>Admin reason</span>
                            <textarea
                              className={styles.textArea}
                              rows={3}
                              value={draft.reason}
                              onChange={(event) =>
                                updateDraft(doctor.user_id, { reason: event.target.value })
                              }
                              placeholder="Required for reject, restore, or terminate."
                            />
                          </label>

                          {doctor.admin_review_reason ? (
                            <div className={styles.statusNotice}>
                              <p className={styles.noticeTitle}>Latest review reason</p>
                              <p className={styles.helperText}>{doctor.admin_review_reason}</p>
                            </div>
                          ) : null}

                          <div className={styles.actionRow}>
                            {!doctor.terminated && doctor.verification_status !== 'verified' ? (
                              <button
                                className={styles.primaryButton}
                                type="button"
                                disabled={busy}
                                onClick={() => void handleVerificationAction(doctor, 'verified')}
                              >
                                {busy ? 'Saving...' : 'Approve doctor'}
                              </button>
                            ) : null}
                            {!doctor.terminated && doctor.verification_status !== 'rejected' ? (
                              <button
                                className={styles.secondaryButton}
                                type="button"
                                disabled={busy}
                                onClick={() => void handleVerificationAction(doctor, 'rejected')}
                              >
                                {busy ? 'Saving...' : 'Reject for changes'}
                              </button>
                            ) : null}
                            {!doctor.terminated && doctor.verification_status === 'rejected' ? (
                              <button
                                className={styles.ghostButton}
                                type="button"
                                disabled={busy}
                                onClick={() => void handleVerificationAction(doctor, 'pending')}
                              >
                                {busy ? 'Saving...' : 'Move to pending'}
                              </button>
                            ) : null}
                            {doctor.terminated ? (
                              <button
                                className={styles.secondaryButton}
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRestore(doctor)}
                              >
                                {busy ? 'Saving...' : 'Restore access'}
                              </button>
                            ) : (
                              <button
                                className={styles.ghostButton}
                                type="button"
                                disabled={busy}
                                onClick={() => void handleTerminate(doctor)}
                              >
                                {busy ? 'Saving...' : 'Terminate access'}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </>
        ) : null}
      </div>
    </main>
  );
}
