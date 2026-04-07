'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminDateTime,
  formatEmailDeliveryStatus,
  formatEmailProviderEventType,
  formatEmailQueueStatus,
  formatEmailRecipientRole,
  formatEmailTemplateKey,
  type AdminEmailDetailResponse,
} from '@/src/features/admin/lib/adminDoctors';

export default function AdminEmailDetailPage({
  notificationId,
}: {
  notificationId: string;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminEmailDetailResponse | null>(null);
  const [pendingReplay, setPendingReplay] = useState(false);
  const [pendingClear, setPendingClear] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const data = await adminFetchJson<AdminEmailDetailResponse>(
          `/api/admin/email/${notificationId}`,
          {
            nextPath: `/admin/email/${notificationId}`,
            method: 'GET',
          }
        );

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
            : 'Something went wrong while loading email detail.'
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
  }, [notificationId]);

  async function handleReplay() {
    setActionError(null);
    setPendingReplay(true);

    try {
      const result = await adminFetchJson<{
        success: true;
        queued: boolean;
        record_id: string | null;
      }>(`/api/admin/email/${notificationId}/replay`, {
        nextPath: `/admin/email/${notificationId}`,
        method: 'POST',
      });

      if (result.record_id) {
        window.location.href = `/admin/email/${result.record_id}`;
        return;
      }

      window.location.reload();
    } catch (caughtError) {
      setActionError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Failed to replay the notification.'
      );
    } finally {
      setPendingReplay(false);
    }
  }

  async function handleClearSuppression() {
    if (!detail?.active_suppression) {
      return;
    }

    setActionError(null);
    setPendingClear(true);

    try {
      await adminFetchJson<{ success: true; email: string }>(
        `/api/admin/email/suppressions/${encodeURIComponent(detail.active_suppression.email)}/clear`,
        {
          nextPath: `/admin/email/${notificationId}`,
          method: 'POST',
        }
      );

      setDetail((current) =>
        current
          ? {
              ...current,
              active_suppression: null,
            }
          : current
      );
    } catch (caughtError) {
      setActionError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Failed to clear the suppression.'
      );
    } finally {
      setPendingClear(false);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Email detail</p>
              <h1 className={styles.title}>Review email delivery history</h1>
              <p className={styles.body}>
                Inspect payloads, rendered content, provider events, and replay state for a
                single notification.
              </p>
            </div>
            <div className={styles.heroActions}>
              <Link className={styles.secondaryButton} href="/admin/email">
                Back to email operations
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading email detail</h2>
            <p className={styles.sectionBody}>Pulling snapshots, events, and replay history.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <p className={styles.noticeTitle}>Email ops issue</p>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && detail ? (
          <>
            {actionError ? (
              <section className={`${styles.infoCard} ${styles.errorCard}`}>
                <p className={styles.noticeTitle}>Action failed</p>
                <p className={styles.sectionBody}>{actionError}</p>
              </section>
            ) : null}

            {detail.active_suppression ? (
              <section className={`${styles.infoCard} ${styles.errorCard}`}>
                <p className={styles.noticeTitle}>Recipient is suppressed</p>
                <p className={styles.sectionBody}>
                  {detail.active_suppression.reason ||
                    'This recipient is currently blocked from delivery.'}
                </p>
                <div className={styles.actionRow}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => void handleClearSuppression()}
                    disabled={pendingClear}
                  >
                    {pendingClear ? 'Clearing…' : 'Clear suppression'}
                  </button>
                </div>
              </section>
            ) : null}

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Notification</p>
                  <h2 className={styles.sectionTitle}>
                    {detail.notification.subject ||
                      formatEmailTemplateKey(detail.notification.template_key)}
                  </h2>
                </div>
                <div className={styles.actionRow}>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => void handleReplay()}
                    disabled={pendingReplay || Boolean(detail.active_suppression)}
                  >
                    {pendingReplay ? 'Replaying…' : 'Replay email'}
                  </button>
                </div>
              </div>

              <div className={styles.detailsGrid}>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Recipient</p>
                  <p className={styles.detailValue}>{detail.notification.to_email}</p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Role</p>
                  <p className={styles.detailValue}>
                    {formatEmailRecipientRole(detail.notification.recipient_role)}
                  </p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Template</p>
                  <p className={styles.detailValue}>
                    {formatEmailTemplateKey(detail.notification.template_key)} v
                    {detail.notification.template_version}
                  </p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Queue status</p>
                  <p className={styles.detailValue}>
                    {formatEmailQueueStatus(detail.notification.queue_status)}
                  </p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Delivery status</p>
                  <p className={styles.detailValue}>
                    {formatEmailDeliveryStatus(detail.notification.delivery_status)}
                  </p>
                </div>
                <div className={styles.detailCard}>
                  <p className={styles.detailTerm}>Created</p>
                  <p className={styles.detailValue}>
                    {formatAdminDateTime(detail.notification.created_at)}
                  </p>
                </div>
              </div>

              {detail.notification.last_error ? (
                <p className={styles.doctorBody}>
                  Last error: {detail.notification.last_error}
                </p>
              ) : null}
            </section>

            <section className={styles.twoColumnLayout}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Payload</p>
                    <h2 className={styles.sectionTitle}>Rendered context</h2>
                  </div>
                </div>
                <pre className={styles.codeBlock}>
                  {JSON.stringify(detail.notification.payload, null, 2)}
                </pre>
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Replay history</p>
                    <h2 className={styles.sectionTitle}>Sends and replays</h2>
                  </div>
                </div>

                {detail.replay_history.length === 0 ? (
                  <div className={styles.emptyStateCompact}>
                    <p className={styles.helperText}>No replay history is available yet.</p>
                  </div>
                ) : (
                  <div className={styles.timelineList}>
                    {detail.replay_history.map((entry) => (
                      <Link
                        key={entry.id}
                        href={`/admin/email/${entry.id}`}
                        className={styles.timelineItemLink}
                      >
                        <article className={styles.timelineItem}>
                          <div className={styles.timelineHeader}>
                            <div>
                              <p className={styles.timelineTitle}>
                                {formatEmailQueueStatus(entry.queue_status)} /{' '}
                                {formatEmailDeliveryStatus(entry.delivery_status)}
                              </p>
                              <p className={styles.timelineMeta}>
                                {formatAdminDateTime(entry.created_at)}
                              </p>
                            </div>
                          </div>
                          <p className={styles.timelineBody}>{entry.to_email}</p>
                        </article>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </section>

            <section className={styles.twoColumnLayout}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>HTML snapshot</p>
                    <h2 className={styles.sectionTitle}>Rendered email</h2>
                  </div>
                </div>

                {detail.notification.html_snapshot ? (
                  <div
                    className={styles.htmlSnapshot}
                    dangerouslySetInnerHTML={{ __html: detail.notification.html_snapshot }}
                  />
                ) : (
                  <div className={styles.emptyStateCompact}>
                    <p className={styles.helperText}>No HTML snapshot has been stored yet.</p>
                  </div>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Text snapshot</p>
                    <h2 className={styles.sectionTitle}>Plain text fallback</h2>
                  </div>
                </div>
                <pre className={styles.codeBlock}>
                  {detail.notification.text_snapshot || 'No text snapshot has been stored yet.'}
                </pre>
              </section>
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Provider events</p>
                  <h2 className={styles.sectionTitle}>Delivery timeline</h2>
                </div>
              </div>

              {detail.events.length === 0 ? (
                <div className={styles.emptyStateCompact}>
                  <p className={styles.helperText}>No provider events have been recorded yet.</p>
                </div>
              ) : (
                <div className={styles.timelineList}>
                  {detail.events.map((event) => (
                    <article key={event.id} className={styles.timelineItem}>
                      <div className={styles.timelineHeader}>
                        <div>
                          <p className={styles.timelineTitle}>
                            {formatEmailProviderEventType(event.event_type)}
                          </p>
                          <p className={styles.timelineMeta}>
                            {formatAdminDateTime(event.event_at)}
                          </p>
                        </div>
                      </div>
                      <p className={styles.timelineBody}>
                        Recipient: {event.recipient_email || 'Not available'}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
