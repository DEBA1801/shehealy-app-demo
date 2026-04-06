'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import AdminActionLogPanel from '@/src/features/admin/components/AdminActionLogPanel';
import AdminNotesPanel from '@/src/features/admin/components/AdminNotesPanel';
import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminCasePriority,
  formatAdminCaseStatus,
  formatAdminDateTime,
  type AdminPatientDetail,
} from '@/src/features/admin/lib/adminDoctors';

export default function AdminPatientDetailPage({ patientUserId }: { patientUserId: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminPatientDetail | null>(null);
  const [adminUserId, setAdminUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [data, session] = await Promise.all([
          adminFetchJson<AdminPatientDetail>(`/api/admin/patients/${patientUserId}`, {
            nextPath: `/admin/patients/${patientUserId}`,
            method: 'GET',
          }),
          adminFetchJson<{ authenticated: true; user: { id: string; email: string | null } }>(
            '/api/admin/me',
            {
              nextPath: `/admin/patients/${patientUserId}`,
              method: 'GET',
            }
          ),
        ]);

        if (!active) {
          return;
        }

        setDetail(data);
        setAdminUserId(session.user.id);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the patient detail.'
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
  }, [patientUserId]);

  async function updateCase(body: Record<string, unknown>) {
    const response = await adminFetchJson<{ case_record: AdminPatientDetail['case_record'] }>(
      `/api/admin/patients/${patientUserId}/case`,
      {
        nextPath: `/admin/patients/${patientUserId}`,
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }
    );

    setDetail((current) =>
      current
        ? {
            ...current,
            case_record: response.case_record,
          }
        : current
    );
  }

  async function handleCreateNote(noteText: string) {
    const response = await adminFetchJson<{ note: AdminPatientDetail['notes'][number] }>(
      `/api/admin/patients/${patientUserId}/notes`,
      {
        nextPath: `/admin/patients/${patientUserId}`,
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
              <p className={styles.eyebrow}>Patient detail</p>
              <h1 className={styles.title}>{detail?.patient.full_name ?? 'Loading patient detail'}</h1>
              <p className={styles.body}>
                Review risk signals, case ownership, profile completeness, and recent activity for this patient.
              </p>
            </div>
            <div className={styles.heroActions}>
              <Link className={styles.secondaryButton} href="/admin/patients">
                Back to risk queue
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading patient detail</h2>
            <p className={styles.sectionBody}>Pulling risk signals, activity, case state, and notes.</p>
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
                  <p className={styles.sectionEyebrow}>Case status</p>
                  <h2 className={styles.sectionTitle}>Risk and ownership</h2>
                </div>
              </div>

              <div className={styles.badgeRow}>
                <span className={styles.badgeDanger}>{formatAdminCasePriority(detail.patient.priority)}</span>
                {detail.case_record ? (
                  <span className={styles.badgeMuted}>
                    {formatAdminCaseStatus(detail.case_record.status)}
                  </span>
                ) : null}
                {detail.case_record?.assigned_admin_name ? (
                  <span className={styles.badgeMuted}>
                    Owned by {detail.case_record.assigned_admin_name}
                  </span>
                ) : null}
              </div>

              {detail.patient.risk_reasons.length === 0 ? (
                <div className={styles.emptyStateCompact}>
                  <p className={styles.helperText}>No active risk reasons were computed for this patient.</p>
                </div>
              ) : (
                <div className={styles.detailList}>
                  {detail.patient.risk_reasons.map((reason) => (
                    <p key={reason} className={styles.helperText}>
                      {reason}
                    </p>
                  ))}
                </div>
              )}

              <div className={styles.actionRow}>
                {adminUserId ? (
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    onClick={() =>
                      void updateCase({
                        assigned_admin_user_id: adminUserId,
                        status: 'in_progress',
                        acknowledge: true,
                      })
                    }
                  >
                    Assign to me
                  </button>
                ) : null}
                <button
                  className={styles.ghostButton}
                  type="button"
                  onClick={() =>
                    void updateCase({
                      status: 'in_progress',
                      acknowledge: true,
                    })
                  }
                >
                  Mark in progress
                </button>
                <button
                  className={styles.ghostButton}
                  type="button"
                  onClick={() =>
                    void updateCase({
                      status: 'resolved',
                    })
                  }
                >
                  Resolve case
                </button>
              </div>
            </section>

            <section className={styles.panel}>
              <div className={styles.detailsGrid}>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Profile completeness</p>
                  <p className={styles.detailValue}>
                    {detail.patient.profile_complete ? 'Complete' : 'Needs updates'}
                  </p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Email</p>
                  <p className={styles.detailValue}>{detail.patient.email ?? 'Not available'}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Phone</p>
                  <p className={styles.detailValue}>{detail.patient.phone_number ?? 'Not available'}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Assessments</p>
                  <p className={styles.detailValue}>{detail.dashboard.assessments}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Chats</p>
                  <p className={styles.detailValue}>{detail.dashboard.chats}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Appointments</p>
                  <p className={styles.detailValue}>{detail.dashboard.appointments}</p>
                </div>
              </div>

              {!detail.patient.profile_complete ? (
                <div className={styles.statusNotice}>
                  <p className={styles.noticeTitle}>Consultation profile needs updates</p>
                  <p className={styles.helperText}>
                    Missing: {detail.patient.consultation_profile_missing_fields.join(', ')}
                  </p>
                </div>
              ) : null}
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Recent activity</p>
                  <h2 className={styles.sectionTitle}>Timeline snapshot</h2>
                </div>
              </div>

              {detail.recent_activity.length === 0 ? (
                <div className={styles.emptyState}>
                  <p className={styles.noticeTitle}>No recent activity</p>
                  <p className={styles.helperText}>This patient has no recent activity to show in the admin timeline.</p>
                </div>
              ) : (
                <div className={styles.timelineList}>
                  {detail.recent_activity.map((event) => (
                    <article key={event.id} className={styles.timelineItem}>
                      <div className={styles.timelineHeader}>
                        <div>
                          <h3 className={styles.timelineTitle}>{event.title}</h3>
                          <p className={styles.timelineMeta}>
                            {formatAdminDateTime(event.timestamp)} • {event.description}
                          </p>
                        </div>
                        {event.href ? (
                          <Link className={styles.inlineLink} href={event.href}>
                            Open
                          </Link>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Consultations</p>
                  <h2 className={styles.sectionTitle}>Open a consultation</h2>
                  <p className={styles.sectionBody}>
                    Consultation-level audit stays inside each appointment record.
                  </p>
                </div>
              </div>

              {detail.consultations.length === 0 ? (
                <div className={styles.emptyState}>
                  <p className={styles.noticeTitle}>No consultations yet</p>
                  <p className={styles.helperText}>
                    This patient does not have any consultations in the admin portal yet.
                  </p>
                </div>
              ) : (
                <div className={styles.timelineList}>
                  {detail.consultations.map((consultation) => (
                    <article key={consultation.appointment_id} className={styles.timelineItem}>
                      <div className={styles.timelineHeader}>
                        <div>
                          <h3 className={styles.timelineTitle}>{consultation.doctor_name}</h3>
                          <p className={styles.timelineMeta}>
                            {formatAdminDateTime(consultation.starts_at)} • {consultation.consultation_mode} •{' '}
                            {consultation.status}
                          </p>
                        </div>
                        <div className={styles.actionRow}>
                          {consultation.has_consultation_note ? (
                            <span className={styles.badgeMuted}>Note present</span>
                          ) : (
                            <span className={styles.badgeDanger}>Note missing</span>
                          )}
                          <Link className={styles.ghostButton} href={consultation.href}>
                            Open consultation
                          </Link>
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
