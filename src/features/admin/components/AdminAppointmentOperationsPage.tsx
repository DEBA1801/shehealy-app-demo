'use client';

import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminCaseStatus,
  formatAdminDateTime,
  formatAdminAppointmentIssue,
  getAdminAppointmentSearchHaystack,
  matchesAdminAppointmentView,
  normalizeAdminAppointmentView,
  type AdminAppointmentQueueItem,
  type AdminAppointmentView,
} from '@/src/features/admin/lib/adminDoctors';

export default function AdminAppointmentOperationsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<AdminAppointmentQueueItem[]>([]);
  const [adminUserId, setAdminUserId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AdminAppointmentView>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [data, session] = await Promise.all([
          adminFetchJson<{ items: AdminAppointmentQueueItem[] }>(
            '/api/admin/appointments',
            {
              nextPath: '/admin/appointments',
              method: 'GET',
            }
          ),
          adminFetchJson<{ authenticated: true; user: { id: string; email: string | null } }>(
            '/api/admin/me',
            {
              nextPath: '/admin/appointments',
              method: 'GET',
            }
          ),
        ]);

        if (!active) {
          return;
        }

        setItems(data.items);
        setAdminUserId(session.user.id);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading appointment exceptions.'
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
        if (!matchesAdminAppointmentView(item, activeView, adminUserId)) {
          return false;
        }

        if (!normalizedQuery) {
          return true;
        }

        return getAdminAppointmentSearchHaystack(item).includes(normalizedQuery);
      }),
    [activeView, adminUserId, items, normalizedQuery]
  );

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Appointment operations</p>
              <h1 className={styles.title}>Manage appointment exceptions</h1>
              <p className={styles.body}>
                Work cancellations, no-shows, reassignment needs, and missing notes from one queue.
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
            <h2 className={styles.sectionTitle}>Loading appointment operations</h2>
            <p className={styles.sectionBody}>Pulling cancellations and queue exceptions.</p>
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
                  Showing {filteredItems.length} of {items.length} exceptions.
                </p>
              </div>

              <div className={styles.toolbar}>
                <div className={styles.searchCard}>
                  <div className={styles.tabRow}>
                    {([
                      ['all', items.length],
                      ['cancelled', items.filter((item) => item.issue_types.includes('cancelled')).length],
                      ['no_show', items.filter((item) => item.issue_types.includes('no_show')).length],
                      ['unassigned', items.filter((item) => item.issue_types.includes('unassigned')).length],
                      [
                        'needs_reassignment',
                        items.filter((item) => item.issue_types.includes('needs_reassignment')).length,
                      ],
                      [
                        'needs_note_follow_through',
                        items.filter((item) => item.issue_types.includes('needs_note_follow_through')).length,
                      ],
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
                        onClick={() => setActiveView(normalizeAdminAppointmentView(value))}
                      >
                        {value === 'all' ? 'All' : formatAdminAppointmentIssue(value as any)}
                        <span className={styles.tabCount}>{count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.searchCard}>
                  <label className={styles.searchLabel} htmlFor="admin-appointment-search">
                    Search the queue
                  </label>
                  <input
                    id="admin-appointment-search"
                    className={styles.searchInput}
                    type="search"
                    placeholder="Search by patient, doctor, status, or issue"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </div>
              </div>
            </section>

            {filteredItems.length === 0 ? (
              <section className={styles.panel}>
                <div className={styles.emptyState}>
                  <p className={styles.noticeTitle}>No appointment exceptions matched this view</p>
                  <p className={styles.helperText}>Try a different filter or clear your search.</p>
                </div>
              </section>
            ) : (
              <section className={styles.panel}>
                <div className={styles.list}>
                  {filteredItems.map((item) => (
                    <article key={item.appointment_id} className={`${styles.doctorCard} ${styles.doctorCardAttention}`}>
                      <div className={styles.doctorHeader}>
                        <div>
                          <div className={styles.badgeRow}>
                            {item.issue_types.map((issue) => (
                              <span key={issue} className={styles.badgeDanger}>
                                {formatAdminAppointmentIssue(issue)}
                              </span>
                            ))}
                            <span className={styles.badgeMuted}>
                              {item.case_record?.status
                                ? formatAdminCaseStatus(item.case_record.status)
                                : 'Open case'}
                            </span>
                            <span className={styles.badgeMuted}>
                              {item.case_record?.assigned_admin_name
                                ? `Owned by ${item.case_record.assigned_admin_name}`
                                : 'Unowned'}
                            </span>
                          </div>
                          <h3 className={styles.doctorName}>
                            {item.patient_name} with {item.doctor_name}
                          </h3>
                          <p className={styles.doctorMeta}>
                            {formatAdminDateTime(item.starts_at)} • {item.status}
                          </p>
                        </div>
                        <div className={styles.actionRow}>
                          <Link className={styles.ghostButton} href={`/admin/appointments/${item.appointment_id}`}>
                            Open detail
                          </Link>
                        </div>
                      </div>
                      <p className={styles.helperText}>{item.issue_summary}</p>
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
