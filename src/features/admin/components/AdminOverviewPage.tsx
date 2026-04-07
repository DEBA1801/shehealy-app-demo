'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type { AdminDashboardResponse, AdminQueuePreviewItem } from '@/src/features/admin/lib/adminDoctors';

function QueuePreview({
  title,
  items,
  fallback,
}: {
  title: string;
  items: AdminQueuePreviewItem[];
  fallback: string;
}) {
  return (
    <article className={styles.workflowCard}>
      <h2 className={styles.workflowTitle}>{title}</h2>

      {items.length === 0 ? (
        <div className={styles.emptyStateCompact}>
          <p className={styles.helperText}>{fallback}</p>
        </div>
      ) : (
        <div className={styles.miniList}>
          {items.map((item) => (
            <Link key={item.id} href={item.href} className={styles.miniListLink}>
              <div>
                <p className={styles.miniListTitle}>{item.title}</p>
                <p className={styles.miniListMeta}>{item.meta}</p>
              </div>
              <span className={styles.listArrow}>Open</span>
            </Link>
          ))}
        </div>
      )}
    </article>
  );
}

export default function AdminOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError(null);

      try {
        const data = await adminFetchJson<AdminDashboardResponse>('/api/admin/dashboard', {
          nextPath: '/admin',
          method: 'GET',
        });

        if (!active) {
          return;
        }

        setDashboard(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the admin command center.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Command center</p>
              <h1 className={styles.title}>Run platform operations</h1>
              <p className={styles.body}>
                Review doctors, monitor risk, and work patient consultations from one place.
              </p>
            </div>

            <div className={styles.heroActions}>
              <Link className={styles.primaryButton} href="/admin/doctors">
                Doctor operations
              </Link>
              <Link className={styles.secondaryButton} href="/admin/patients">
                Patient risk queue
              </Link>
              <Link className={styles.ghostButton} href="/admin/appointments">
                Appointment exceptions
              </Link>
              <Link className={styles.ghostButton} href="/admin/email">
                Email operations
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading command center</h2>
            <p className={styles.sectionBody}>Pulling live metrics and queues.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <p className={styles.noticeTitle}>Admin issue</p>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && dashboard ? (
          <>
            <section className={styles.metricsGrid}>
              {dashboard.metrics.map((metric) => (
                <Link key={metric.id} href={metric.href} className={styles.metricLinkCard}>
                  <article className={styles.metricCard}>
                    <p className={styles.metricLabel}>{metric.label}</p>
                    <p className={styles.metricValue}>{metric.value}</p>
                    <p className={styles.metricMeta}>{metric.meta}</p>
                  </article>
                </Link>
              ))}
            </section>

            <section className={styles.workflowGrid}>
              <QueuePreview
                title="Doctor review queue"
                items={dashboard.queue_previews.pending_doctors}
                fallback="No doctors are waiting in the review queue right now."
              />
              <QueuePreview
                title="High-risk patients"
                items={dashboard.queue_previews.high_risk_patients}
                fallback="No patient risk cases are currently surfaced."
              />
              <QueuePreview
                title="Appointment exceptions"
                items={dashboard.queue_previews.appointment_exceptions}
                fallback="No appointment exceptions are waiting right now."
              />
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Quick links</p>
                  <h2 className={styles.sectionTitle}>Open a workspace</h2>
                </div>
              </div>

              <div className={styles.linkGrid}>
                <Link href="/admin/doctors" className={styles.linkCard}>
                  <p className={styles.miniListTitle}>Doctor operations</p>
                  <p className={styles.miniListMeta}>Reviews, readiness, access, and notes.</p>
                </Link>
                <Link href="/admin/patients" className={styles.linkCard}>
                  <p className={styles.miniListTitle}>Patient risk queue</p>
                  <p className={styles.miniListMeta}>Risk signals, ownership, and follow-up.</p>
                </Link>
                <Link href="/admin/appointments" className={styles.linkCard}>
                  <p className={styles.miniListTitle}>Appointment operations</p>
                  <p className={styles.miniListMeta}>No-shows, cancellations, and reassignments.</p>
                </Link>
                <Link href="/admin/email" className={styles.linkCard}>
                  <p className={styles.miniListTitle}>Email operations</p>
                  <p className={styles.miniListMeta}>Delivery status, suppressions, and replay.</p>
                </Link>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
