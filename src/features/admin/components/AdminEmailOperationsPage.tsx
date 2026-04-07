'use client';

import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminDateTime,
  formatEmailDeliveryStatus,
  formatEmailQueueStatus,
  formatEmailRecipientRole,
  formatEmailTemplateKey,
  getAdminEmailSearchHaystack,
  matchesAdminEmailView,
  normalizeAdminEmailView,
  type AdminEmailSuppressionsResponse,
  type AdminEmailView,
  type AdminEmailListResponse,
} from '@/src/features/admin/lib/adminDoctors';
import type {
  EmailNotificationListItem,
  EmailRecipientSuppressionRecord,
  EmailRecipientRole,
  EmailTemplateKey,
} from '@/src/shared/lib/notifications/types';

function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function matchesDateRange(
  value: string,
  dateFrom: string,
  dateTo: string
): boolean {
  const timestamp = getTimestampMs(value);

  if (timestamp <= 0) {
    return false;
  }

  if (dateFrom) {
    const from = Date.parse(`${dateFrom}T00:00:00.000Z`);

    if (Number.isFinite(from) && timestamp < from) {
      return false;
    }
  }

  if (dateTo) {
    const to = Date.parse(`${dateTo}T23:59:59.999Z`);

    if (Number.isFinite(to) && timestamp > to) {
      return false;
    }
  }

  return true;
}

export default function AdminEmailOperationsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<EmailNotificationListItem[]>([]);
  const [suppressions, setSuppressions] = useState<EmailRecipientSuppressionRecord[]>([]);
  const [activeView, setActiveView] = useState<AdminEmailView>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [recipientRole, setRecipientRole] = useState<'all' | EmailRecipientRole>('all');
  const [templateKey, setTemplateKey] = useState<'all' | EmailTemplateKey>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [clearingEmail, setClearingEmail] = useState<string | null>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [notifications, suppressionData] = await Promise.all([
          adminFetchJson<AdminEmailListResponse>('/api/admin/email', {
            nextPath: '/admin/email',
            method: 'GET',
          }),
          adminFetchJson<AdminEmailSuppressionsResponse>('/api/admin/email/suppressions', {
            nextPath: '/admin/email',
            method: 'GET',
          }),
        ]);

        if (!active) {
          return;
        }

        setItems(notifications.items);
        setSuppressions(suppressionData.items);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading email operations.'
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
        if (!matchesAdminEmailView(item, activeView)) {
          return false;
        }

        if (!matchesDateRange(item.created_at, dateFrom, dateTo)) {
          return false;
        }

        if (recipientRole !== 'all' && item.recipient_role !== recipientRole) {
          return false;
        }

        if (templateKey !== 'all' && item.template_key !== templateKey) {
          return false;
        }

        if (!normalizedQuery) {
          return true;
        }

        return getAdminEmailSearchHaystack(item).includes(normalizedQuery);
      }),
    [activeView, dateFrom, dateTo, items, normalizedQuery, recipientRole, templateKey]
  );

  const activeSuppressions = useMemo(
    () => suppressions.filter((entry) => !entry.cleared_at),
    [suppressions]
  );
  const availableTemplates = useMemo(
    () => [...new Set(items.map((item) => item.template_key))].sort(),
    [items]
  );

  const summary = useMemo(
    () => ({
      pending: items.filter((item) => item.queue_status === 'pending').length,
      processing: items.filter((item) => item.queue_status === 'processing').length,
      failed: items.filter((item) => item.queue_status === 'failed').length,
      delivered: items.filter((item) => item.delivery_status === 'delivered').length,
      bounced: items.filter((item) => item.delivery_status === 'bounced').length,
      suppressed: items.filter((item) => item.delivery_status === 'suppressed').length,
    }),
    [items]
  );

  async function handleClearSuppression(email: string) {
    setActionError(null);
    setClearingEmail(email);

    try {
      await adminFetchJson<{ success: true; email: string }>(
        `/api/admin/email/suppressions/${encodeURIComponent(email)}/clear`,
        {
          nextPath: '/admin/email',
          method: 'POST',
        }
      );

      setSuppressions((current) =>
        current.map((entry) =>
          entry.email === email
            ? {
                ...entry,
                cleared_at: new Date().toISOString(),
              }
            : entry
        )
      );
      setItems((current) =>
        current.map((item) =>
          item.to_email === email
            ? {
                ...item,
                active_suppression: null,
              }
            : item
        )
      );
    } catch (caughtError) {
      setActionError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Failed to clear the suppression.'
      );
    } finally {
      setClearingEmail(null);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Email operations</p>
              <h1 className={styles.title}>Monitor delivery and triage failures</h1>
              <p className={styles.body}>
                Review queue state, track real delivery outcomes, and clear suppressions from
                one admin workspace.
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
            <h2 className={styles.sectionTitle}>Loading email operations</h2>
            <p className={styles.sectionBody}>Pulling queue, delivery, and suppression state.</p>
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
            <section className={styles.metricsGridCompact}>
              {([
                ['Pending', summary.pending],
                ['Processing', summary.processing],
                ['Failed', summary.failed],
                ['Delivered', summary.delivered],
                ['Bounced', summary.bounced],
                ['Suppressed', summary.suppressed],
              ] as Array<[string, number]>).map(([label, value]) => (
                <article key={label} className={styles.metricCard}>
                  <p className={styles.metricLabel}>{label}</p>
                  <p className={styles.metricValue}>{value}</p>
                </article>
              ))}
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Queue filters</p>
                  <h2 className={styles.sectionTitle}>Filter email notifications</h2>
                </div>
                <p className={styles.resultsMeta}>
                  Showing {filteredItems.length} of {items.length} emails.
                </p>
              </div>

              <div className={styles.toolbar}>
                <div className={styles.searchCard}>
                  <div className={styles.tabRow}>
                    {([
                      ['all', items.length],
                      ['pending', summary.pending],
                      ['processing', summary.processing],
                      ['failed', summary.failed],
                      ['delivered', summary.delivered],
                      ['bounced', summary.bounced],
                      ['suppressed', summary.suppressed],
                    ] as Array<[string, number]>).map(([value, count]) => (
                      <button
                        key={value}
                        type="button"
                        className={`${styles.tabButton} ${
                          activeView === value ? styles.tabButtonActive : ''
                        }`.trim()}
                        onClick={() => setActiveView(normalizeAdminEmailView(value))}
                      >
                        {value === 'all'
                          ? 'All'
                          : value.charAt(0).toUpperCase() + value.slice(1).replace('_', ' ')}
                        <span className={styles.tabCount}>{count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.searchCard}>
                  <label className={styles.searchLabel} htmlFor="admin-email-search">
                    Search by recipient, subject, template, or status
                  </label>
                  <input
                    id="admin-email-search"
                    className={styles.searchInput}
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search email notifications"
                  />
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="admin-email-date-from">
                    Created from
                  </label>
                  <input
                    id="admin-email-date-from"
                    className={styles.searchInput}
                    type="date"
                    value={dateFrom}
                    onChange={(event) => setDateFrom(event.target.value)}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="admin-email-date-to">
                    Created to
                  </label>
                  <input
                    id="admin-email-date-to"
                    className={styles.searchInput}
                    type="date"
                    value={dateTo}
                    onChange={(event) => setDateTo(event.target.value)}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="admin-email-role">
                    Recipient role
                  </label>
                  <select
                    id="admin-email-role"
                    className={styles.selectInput}
                    value={recipientRole}
                    onChange={(event) =>
                      setRecipientRole(event.target.value as 'all' | EmailRecipientRole)
                    }
                  >
                    <option value="all">All roles</option>
                    <option value="admin">Admin</option>
                    <option value="doctor">Doctor</option>
                    <option value="patient">Patient</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="admin-email-template">
                    Template
                  </label>
                  <select
                    id="admin-email-template"
                    className={styles.selectInput}
                    value={templateKey}
                    onChange={(event) =>
                      setTemplateKey(event.target.value as 'all' | EmailTemplateKey)
                    }
                  >
                    <option value="all">All templates</option>
                    {availableTemplates.map((entry) => (
                      <option key={entry} value={entry}>
                        {formatEmailTemplateKey(entry)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="admin-email-suppression-count">
                    Active suppressions
                  </label>
                  <div id="admin-email-suppression-count" className={styles.detailCard}>
                    <p className={styles.detailValue}>{activeSuppressions.length}</p>
                  </div>
                </div>
              </div>
            </section>

            {actionError ? (
              <section className={`${styles.infoCard} ${styles.errorCard}`}>
                <p className={styles.noticeTitle}>Email ops issue</p>
                <p className={styles.sectionBody}>{actionError}</p>
              </section>
            ) : null}

            <section className={styles.twoColumnLayout}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Notification queue</p>
                    <h2 className={styles.sectionTitle}>Delivery timeline</h2>
                  </div>
                </div>

                {filteredItems.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p className={styles.noticeTitle}>No emails matched this view</p>
                    <p className={styles.helperText}>Try another filter or clear your search.</p>
                  </div>
                ) : (
                  <div className={styles.list}>
                    {filteredItems.map((item) => (
                      <article key={item.id} className={styles.doctorCard}>
                        <div className={styles.doctorHeader}>
                          <div>
                            <div className={styles.badgeRow}>
                              <span className={styles.badgeMuted}>
                                {formatEmailRecipientRole(item.recipient_role)}
                              </span>
                              <span className={styles.badgeMuted}>
                                {formatEmailQueueStatus(item.queue_status)}
                              </span>
                              <span
                                className={
                                  item.delivery_status === 'delivered'
                                    ? styles.badgeSuccess
                                    : item.delivery_status === 'bounced' ||
                                        item.delivery_status === 'complained' ||
                                        item.delivery_status === 'suppressed'
                                      ? styles.badgeDanger
                                      : styles.badgeAccent
                                }
                              >
                                {formatEmailDeliveryStatus(item.delivery_status)}
                              </span>
                              {item.active_suppression ? (
                                <span className={styles.badgeDanger}>Suppressed</span>
                              ) : null}
                            </div>
                            <h3 className={styles.doctorName}>
                              {item.subject || formatEmailTemplateKey(item.template_key)}
                            </h3>
                            <p className={styles.doctorMeta}>{item.to_email}</p>
                          </div>

                          <div className={styles.actionRow}>
                            <Link className={styles.secondaryButton} href={`/admin/email/${item.id}`}>
                              Open detail
                            </Link>
                          </div>
                        </div>

                        <div className={styles.detailsGrid}>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Template</p>
                            <p className={styles.detailValue}>
                              {formatEmailTemplateKey(item.template_key)}
                            </p>
                          </div>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Created</p>
                            <p className={styles.detailValue}>
                              {formatAdminDateTime(item.created_at)}
                            </p>
                          </div>
                          <div className={styles.detailCard}>
                            <p className={styles.detailTerm}>Last event</p>
                            <p className={styles.detailValue}>
                              {item.provider_last_event_type || 'Not available'}
                            </p>
                          </div>
                        </div>

                        {item.last_error ? (
                          <p className={styles.doctorBody}>Last error: {item.last_error}</p>
                        ) : null}
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Suppressions</p>
                    <h2 className={styles.sectionTitle}>Blocked recipients</h2>
                  </div>
                </div>

                {activeSuppressions.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p className={styles.noticeTitle}>No active suppressions</p>
                    <p className={styles.helperText}>
                      Bounces, complaints, and provider suppressions will appear here.
                    </p>
                  </div>
                ) : (
                  <div className={styles.timelineList}>
                    {activeSuppressions.map((entry) => (
                      <article key={entry.id} className={styles.timelineItem}>
                        <div className={styles.timelineHeader}>
                          <div>
                            <p className={styles.timelineTitle}>{entry.email}</p>
                            <p className={styles.timelineMeta}>
                              {entry.source} • {formatAdminDateTime(entry.suppressed_at)}
                            </p>
                          </div>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => void handleClearSuppression(entry.email)}
                            disabled={clearingEmail === entry.email}
                          >
                            {clearingEmail === entry.email ? 'Clearing…' : 'Clear'}
                          </button>
                        </div>
                        <p className={styles.timelineBody}>
                          {entry.reason || 'Recipient is currently blocked from delivery.'}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
