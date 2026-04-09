'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import AdminActionLogPanel from '@/src/features/admin/components/AdminActionLogPanel';
import AdminNotesPanel from '@/src/features/admin/components/AdminNotesPanel';
import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminDateTime,
  formatAdminDoctorFee,
  formatAdminDoctorStatus,
  getAdminDoctorDirectoryLabel,
  type AdminDoctorDetail,
} from '@/src/features/admin/lib/adminDoctors';
import { formatDoctorDisplayName } from '@/src/shared/lib/doctorName';

export default function AdminDoctorDetailPage({ doctorUserId }: { doctorUserId: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminDoctorDetail | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDetail() {
      setLoading(true);
      setError(null);

      try {
        const data = await adminFetchJson<AdminDoctorDetail>(`/api/admin/doctors/${doctorUserId}`, {
          nextPath: `/admin/doctors/${doctorUserId}`,
          method: 'GET',
        });

        if (!active) {
          return;
        }

        setDetail(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the doctor detail.'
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
  }, [doctorUserId]);

  async function handleCreateNote(noteText: string) {
    const response = await adminFetchJson<{ note: AdminDoctorDetail['notes'][number] }>(
      `/api/admin/doctors/${doctorUserId}/notes`,
      {
        nextPath: `/admin/doctors/${doctorUserId}`,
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
              <p className={styles.eyebrow}>Doctor detail</p>
              <h1 className={styles.title}>
                {detail ? formatDoctorDisplayName(detail.doctor.full_name, 'Loading provider detail') : 'Loading provider detail'}
              </h1>
              <p className={styles.body}>
                Drill into profile readiness, workload, slots, and recent admin context for this provider.
              </p>
            </div>

            <div className={styles.heroActions}>
              <Link className={styles.secondaryButton} href="/admin/doctors">
                Back to doctors
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading doctor detail</h2>
            <p className={styles.sectionBody}>
              Pulling profile state, performance metrics, notes, and available slots.
            </p>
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
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Provider status</p>
                  <h2 className={styles.sectionTitle}>Profile and directory state</h2>
                  <p className={styles.sectionBody}>
                    Use this view to understand whether the provider is review-ready and directory-ready.
                  </p>
                </div>
              </div>

              <div className={styles.detailsGrid}>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Admin state</p>
                  <p className={styles.detailValue}>{formatAdminDoctorStatus(detail.doctor)}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Directory state</p>
                  <p className={styles.detailValue}>{getAdminDoctorDirectoryLabel(detail.doctor)}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Fee</p>
                  <p className={styles.detailValue}>{formatAdminDoctorFee(detail.doctor)}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Languages</p>
                  <p className={styles.detailValue}>
                    {detail.doctor.languages.length > 0
                      ? detail.doctor.languages.join(', ')
                      : 'Not provided'}
                  </p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Consultation modes</p>
                  <p className={styles.detailValue}>
                    {detail.doctor.consultation_modes.length > 0
                      ? detail.doctor.consultation_modes.join(', ')
                      : 'Not provided'}
                  </p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Specializations</p>
                  <p className={styles.detailValue}>
                    {detail.doctor.specialization_names.length > 0
                      ? detail.doctor.specialization_names.join(', ')
                      : 'No specialization linked'}
                  </p>
                </div>
              </div>

              {!detail.doctor.readiness.ready_for_directory ? (
                <div className={styles.statusNotice}>
                  <p className={styles.noticeTitle}>Directory readiness is incomplete</p>
                  <p className={styles.helperText}>
                    Missing: {detail.doctor.readiness.missing_fields.join(', ')}
                  </p>
                </div>
              ) : null}

              {detail.doctor.admin_review_reason ? (
                <div className={styles.statusNotice}>
                  <p className={styles.noticeTitle}>Latest review reason</p>
                  <p className={styles.helperText}>{detail.doctor.admin_review_reason}</p>
                </div>
              ) : null}
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Performance snapshot</p>
                  <h2 className={styles.sectionTitle}>Workload and operational health</h2>
                </div>
              </div>

              <div className={styles.metricsGridCompact}>
                <article className={styles.metricCard}>
                  <p className={styles.metricLabel}>Assigned patients</p>
                  <p className={styles.metricValue}>{detail.doctor.performance.assigned_patients_count}</p>
                </article>
                <article className={styles.metricCard}>
                  <p className={styles.metricLabel}>Available slots</p>
                  <p className={styles.metricValue}>{detail.doctor.performance.available_slots_count}</p>
                </article>
                <article className={styles.metricCard}>
                  <p className={styles.metricLabel}>Completed consults</p>
                  <p className={styles.metricValue}>{detail.doctor.performance.completed_appointments_count}</p>
                </article>
                <article className={styles.metricCard}>
                  <p className={styles.metricLabel}>Missing notes</p>
                  <p className={styles.metricValue}>{detail.doctor.performance.notes_missing_count}</p>
                </article>
                <article className={styles.metricCard}>
                  <p className={styles.metricLabel}>Overdue follow-ups</p>
                  <p className={styles.metricValue}>{detail.doctor.performance.overdue_follow_ups_count}</p>
                </article>
                <article className={styles.metricCard}>
                  <p className={styles.metricLabel}>No-shows</p>
                  <p className={styles.metricValue}>{detail.doctor.performance.no_show_appointments_count}</p>
                </article>
              </div>
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Availability</p>
                  <h2 className={styles.sectionTitle}>Upcoming open slots</h2>
                </div>
              </div>

              {detail.available_slots.length === 0 ? (
                <div className={styles.emptyState}>
                  <p className={styles.noticeTitle}>No open slots right now</p>
                  <p className={styles.helperText}>
                    This provider does not currently have future availability surfaced to the admin portal.
                  </p>
                </div>
              ) : (
                <div className={styles.timelineList}>
                  {detail.available_slots.map((slot) => (
                    <article key={slot.id} className={styles.timelineItem}>
                      <div className={styles.timelineHeader}>
                        <div>
                          <h3 className={styles.timelineTitle}>{formatAdminDateTime(slot.starts_at)}</h3>
                          <p className={styles.timelineMeta}>
                            {slot.mode} {slot.location_label ? `• ${slot.location_label}` : ''}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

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
