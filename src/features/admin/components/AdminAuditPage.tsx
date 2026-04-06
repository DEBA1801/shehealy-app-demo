'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminCasePriority,
  formatAdminCaseStatus,
  formatAdminDateTime,
  type AdminAuditLogListResponse,
} from '@/src/features/admin/lib/adminDoctors';

export default function AdminAuditPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    actor: '',
    entityType: 'all',
    actionType: '',
    openOnly: false,
  });
  const [audit, setAudit] = useState<AdminAuditLogListResponse | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const searchParams = new URLSearchParams();

        if (filters.actor.trim()) {
          searchParams.set('actor', filters.actor.trim());
        }

        if (filters.entityType !== 'all') {
          searchParams.set('entity_type', filters.entityType);
        }

        if (filters.actionType.trim()) {
          searchParams.set('action_type', filters.actionType.trim());
        }

        if (filters.openOnly) {
          searchParams.set('open_only', 'true');
        }

        const data = await adminFetchJson<AdminAuditLogListResponse>(
          `/api/admin/audit${searchParams.toString() ? `?${searchParams.toString()}` : ''}`,
          {
            nextPath: '/admin/audit',
            method: 'GET',
          }
        );

        if (!active) {
          return;
        }

        setAudit(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading admin audit logs.'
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
  }, [filters]);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Governance</p>
              <h1 className={styles.title}>Review case audit</h1>
              <p className={styles.body}>Audit now lives inside each doctor, patient, and appointment case.</p>
            </div>
          </div>
        </section>

        <section className={styles.panel}>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Actor user ID</span>
              <input
                className={styles.searchInput}
                value={filters.actor}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, actor: event.target.value }))
                }
                placeholder="Filter by admin user ID"
              />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Entity type</span>
              <select
                className={styles.selectInput}
                value={filters.entityType}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, entityType: event.target.value }))
                }
              >
                {['all', 'doctor', 'patient', 'appointment'].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Action type</span>
              <input
                className={styles.searchInput}
                value={filters.actionType}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, actionType: event.target.value }))
                }
                placeholder="Filter by action name"
              />
            </label>
            <label className={styles.checkboxField}>
              <input
                type="checkbox"
                checked={filters.openOnly}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, openOnly: event.target.checked }))
                }
              />
              <span>Open cases only</span>
            </label>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading audit history</h2>
            <p className={styles.sectionBody}>Pulling action logs.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <p className={styles.noticeTitle}>Admin issue</p>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && audit ? (
          <section className={styles.panel}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Results</p>
                <h2 className={styles.sectionTitle}>Case audit</h2>
              </div>
              <p className={styles.resultsMeta}>
                {audit.total_cases} cases • {audit.total_actions} actions
              </p>
            </div>

            {audit.items.length === 0 ? (
              <div className={styles.emptyState}>
                <p className={styles.noticeTitle}>No audit cases matched these filters</p>
                <p className={styles.helperText}>Adjust the filters to widen the audit search.</p>
              </div>
            ) : (
              <div className={styles.list}>
                {audit.items.map((item) => (
                  <article key={item.id} className={styles.doctorCard}>
                    <div className={styles.doctorHeader}>
                      <div>
                        <div className={styles.badgeRow}>
                          <span className={styles.badgeMuted}>{item.entity_type}</span>
                          {item.case_record ? (
                            <span className={styles.badgeMuted}>
                              {formatAdminCaseStatus(item.case_record.status)}
                            </span>
                          ) : null}
                          {item.case_record ? (
                            <span className={styles.badgeMuted}>
                              {formatAdminCasePriority(item.case_record.priority)}
                            </span>
                          ) : null}
                          <span className={styles.badgeMuted}>
                            {item.case_record?.assigned_admin_name
                              ? `Owned by ${item.case_record.assigned_admin_name}`
                              : 'Unowned'}
                          </span>
                        </div>
                        <h3 className={styles.doctorName}>{item.title}</h3>
                        <p className={styles.doctorMeta}>
                          {item.actions.length} action{item.actions.length === 1 ? '' : 's'} • last updated{' '}
                          {formatAdminDateTime(item.latest_action_at)}
                        </p>
                      </div>
                      <div className={styles.actionRow}>
                        <Link className={styles.ghostButton} href={item.href}>
                          Open case
                        </Link>
                      </div>
                    </div>

                    <div className={styles.timelineList}>
                      {item.actions.map((action) => (
                        <article key={action.id} className={styles.timelineItem}>
                          <div className={styles.timelineHeader}>
                            <div>
                              <h4 className={styles.timelineTitle}>
                                {action.action_type.replace(/_/g, ' ')}
                              </h4>
                              <p className={styles.timelineMeta}>
                                {action.actor.full_name ?? action.actor.email ?? 'Admin'} •{' '}
                                {formatAdminDateTime(action.created_at)}
                              </p>
                            </div>
                          </div>
                          {action.reason ? <p className={styles.timelineBody}>{action.reason}</p> : null}
                        </article>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}
      </div>
    </main>
  );
}
