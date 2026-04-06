'use client';

import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminCasePriority,
  formatAdminCaseStatus,
  getAdminPatientSearchHaystack,
  matchesAdminPatientRiskView,
  normalizeAdminPatientRiskView,
  type AdminPatientRiskItem,
  type AdminPatientRiskView,
} from '@/src/features/admin/lib/adminDoctors';

export default function AdminPatientRiskPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<AdminPatientRiskItem[]>([]);
  const [adminUserId, setAdminUserId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AdminPatientRiskView>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [queue, session] = await Promise.all([
          adminFetchJson<{ items: AdminPatientRiskItem[] }>('/api/admin/patients/risk', {
            nextPath: '/admin/patients',
            method: 'GET',
          }),
          adminFetchJson<{ authenticated: true; user: { id: string; email: string | null } }>(
            '/api/admin/me',
            {
              nextPath: '/admin/patients',
              method: 'GET',
            }
          ),
        ]);

        if (!active) {
          return;
        }

        setItems(queue.items);
        setAdminUserId(session.user.id);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the patient risk queue.'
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
  }, []);

  const normalizedQuery = deferredSearchQuery.trim().toLowerCase();
  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        if (!matchesAdminPatientRiskView(item, activeView, adminUserId)) {
          return false;
        }

        if (!normalizedQuery) {
          return true;
        }

        return getAdminPatientSearchHaystack(item).includes(normalizedQuery);
      }),
    [activeView, adminUserId, items, normalizedQuery]
  );

  async function updateCase(
    patientUserId: string,
    body: Record<string, unknown>
  ) {
    const response = await adminFetchJson<{ case_record: AdminPatientRiskItem['case_record'] }>(
      `/api/admin/patients/${patientUserId}/case`,
      {
        nextPath: '/admin/patients',
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }
    );

    setItems((current) =>
      current.map((item) =>
        item.patient_user_id === patientUserId
          ? {
              ...item,
              case_record: response.case_record,
            }
          : item
      )
    );
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Patient risk queue</p>
              <h1 className={styles.title}>Monitor patient risk</h1>
              <p className={styles.body}>
                Surface escalations, overdue reviews, no-shows, and follow-up debt early.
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
            <h2 className={styles.sectionTitle}>Loading patient risk queue</h2>
            <p className={styles.sectionBody}>Gathering escalations and case assignments.</p>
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
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Queue filters</p>
                  <h2 className={styles.sectionTitle}>Filter the queue</h2>
                </div>
                <p className={styles.resultsMeta}>
                  Showing {filteredItems.length} of {items.length} patients.
                </p>
              </div>

              <div className={styles.toolbar}>
                <div className={styles.searchCard}>
                  <div className={styles.tabRow}>
                    {([
                      ['all', items.length],
                      ['urgent', items.filter((item) => item.priority === 'urgent').length],
                      ['high', items.filter((item) => ['high', 'urgent'].includes(item.priority)).length],
                      ['open', items.filter((item) => item.case_record?.status !== 'resolved').length],
                      ['resolved', items.filter((item) => item.case_record?.status === 'resolved').length],
                      [
                        'owned_by_me',
                        adminUserId
                          ? items.filter(
                              (item) => item.case_record?.assigned_admin_user_id === adminUserId
                            ).length
                          : 0,
                      ],
                      [
                        'unowned',
                        items.filter((item) => !item.case_record?.assigned_admin_user_id).length,
                      ],
                    ] as Array<[string, number]>).map(([value, count]) => (
                      <button
                        key={value}
                        type="button"
                        className={`${styles.tabButton} ${
                          activeView === value ? styles.tabButtonActive : ''
                        }`.trim()}
                        onClick={() => setActiveView(normalizeAdminPatientRiskView(value))}
                      >
                        {value === 'all' ? 'All' : value.replace(/_/g, ' ')}
                        <span className={styles.tabCount}>{count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.searchCard}>
                  <label className={styles.searchLabel} htmlFor="admin-patient-search">
                    Search the queue
                  </label>
                  <input
                    id="admin-patient-search"
                    className={styles.searchInput}
                    type="search"
                    placeholder="Search by patient, email, care status, or risk signal"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </div>
              </div>
            </section>

            {filteredItems.length === 0 ? (
              <section className={styles.panel}>
                <div className={styles.emptyState}>
                  <p className={styles.noticeTitle}>No patients matched this view</p>
                  <p className={styles.helperText}>
                    Try a different filter or clear your search to see more of the queue.
                  </p>
                </div>
              </section>
            ) : (
              <section className={styles.panel}>
                <div className={styles.list}>
                  {filteredItems.map((item) => (
                    <article key={item.patient_user_id} className={`${styles.doctorCard} ${styles.doctorCardAttention}`}>
                      <div className={styles.doctorHeader}>
                        <div>
                          <div className={styles.badgeRow}>
                            <span className={styles.badgeDanger}>{formatAdminCasePriority(item.priority)}</span>
                            {item.case_record ? (
                              <span className={styles.badgeMuted}>
                                {formatAdminCaseStatus(item.case_record.status)}
                              </span>
                            ) : null}
                            <span className={styles.badgeMuted}>
                              {item.case_record?.assigned_admin_name
                                ? `Owned by ${item.case_record.assigned_admin_name}`
                                : 'Unowned'}
                            </span>
                          </div>
                          <h3 className={styles.doctorName}>{item.patient_name}</h3>
                          <p className={styles.doctorMeta}>
                            {item.patient_email ?? 'No email on file'}{' '}
                            {item.care_status ? `• ${item.care_status.replace(/_/g, ' ')}` : ''}
                          </p>
                        </div>
                        <div className={styles.actionRow}>
                          <Link className={styles.ghostButton} href={`/admin/patients/${item.patient_user_id}`}>
                            Open detail
                          </Link>
                        </div>
                      </div>

                      <div className={styles.detailList}>
                        {item.risk_reasons.map((reason) => (
                          <p key={reason} className={styles.helperText}>
                            {reason}
                          </p>
                        ))}
                      </div>

                      <div className={styles.detailsGrid}>
                        <div className={styles.detailCard}>
                          <p className={styles.detailTerm}>Severity</p>
                          <p className={styles.detailValue}>{item.latest_chat_severity ?? 'No recent chat'}</p>
                        </div>
                        <div className={styles.detailCard}>
                          <p className={styles.detailTerm}>Overdue follow-ups</p>
                          <p className={styles.detailValue}>{item.due_follow_up_count}</p>
                        </div>
                        <div className={styles.detailCard}>
                          <p className={styles.detailTerm}>No-shows</p>
                          <p className={styles.detailValue}>{item.no_show_appointments_count}</p>
                        </div>
                      </div>

                      <div className={styles.actionRow}>
                        <button
                          className={styles.ghostButton}
                          type="button"
                          onClick={() =>
                            void updateCase(item.patient_user_id, {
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
                            void updateCase(item.patient_user_id, {
                              status: 'resolved',
                            })
                          }
                        >
                          Resolve case
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}
