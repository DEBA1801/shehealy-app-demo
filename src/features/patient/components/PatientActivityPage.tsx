'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import styles from '@/src/features/patient/components/PatientPortalPage.module.css';
import {
  PortalEmptyState,
  PortalLoadingState,
} from '@/src/features/patient/components/PatientPortalStates';
import type {
  PatientActivityFilter,
  PatientDashboardTimelineEvent,
} from '@/src/features/patient/lib/patientPortal';
import { usePatientDashboardData } from '@/src/features/patient/lib/usePatientDashboardData';
import { usePatientPaginatedCollection } from '@/src/features/patient/lib/usePatientPaginatedCollection';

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

function getTimelineLabel(event: PatientDashboardTimelineEvent): string {
  switch (event.kind) {
    case 'assessment_started':
      return 'Assessment';
    case 'assessment_completed':
      return 'Report';
    case 'chat_started':
      return 'Chat';
    case 'chat_active':
      return 'Follow-up';
    case 'appointment_booked':
      return 'Consultation';
    case 'appointment_cancelled':
      return 'Cancelled';
    default:
      return 'Journey';
  }
}

function getFilterLabel(filter: PatientActivityFilter): string {
  switch (filter) {
    case 'all':
      return 'All';
    case 'reports':
      return 'Reports';
    case 'chats':
      return 'Chats';
    case 'consultations':
      return 'Consultations';
    default:
      return filter;
  }
}

function getRelativeDateGroupLabel(dateString: string, now = new Date()): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Older';
  }

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfEventDay = new Date(date);
  startOfEventDay.setHours(0, 0, 0, 0);

  const dayDifference = Math.floor(
    (startOfToday.getTime() - startOfEventDay.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (dayDifference === 0) {
    return 'Today';
  }

  if (dayDifference > 0 && dayDifference < 7) {
    return 'This week';
  }

  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth()
  ) {
    return 'Earlier this month';
  }

  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function groupActivityEvents(events: PatientDashboardTimelineEvent[]) {
  const groups = new Map<string, PatientDashboardTimelineEvent[]>();

  for (const event of events) {
    const label = getRelativeDateGroupLabel(event.timestamp);
    const current = groups.get(label) ?? [];
    current.push(event);
    groups.set(label, current);
  }

  return [...groups.entries()].map(([label, items]) => ({ label, items }));
}

export default function PatientActivityPage() {
  const [activityFilter, setActivityFilter] = useState<PatientActivityFilter>('all');
  const dashboardState = usePatientDashboardData('/patient/activity');
  const activity = usePatientPaginatedCollection<PatientDashboardTimelineEvent>({
    endpoint: '/api/patient/activity',
    nextPath: '/patient/activity',
    limit: 12,
    query: { type: activityFilter },
  });
  const loading = dashboardState.loading || activity.loading;
  const error = dashboardState.error ?? activity.error;
  const groupedActivity = useMemo(() => groupActivityEvents(activity.items), [activity.items]);
  const latestActivityTimestamp = activity.items[0]?.timestamp ?? null;
  const summaryCards = dashboardState.dashboard
    ? [
        {
          label: 'Assessments',
          value: dashboardState.dashboard.counts.assessments,
          note: 'Reports and guided check-ins recorded in your journey.',
        },
        {
          label: 'Saheli chats',
          value: dashboardState.dashboard.counts.chats,
          note: 'Conversations you can revisit whenever you need support.',
        },
        {
          label: 'Consultations',
          value: dashboardState.dashboard.counts.appointments,
          note: `${dashboardState.dashboard.counts.upcoming_appointments} upcoming support sessions scheduled.`,
        },
        {
          label: 'Latest activity',
          value: latestActivityTimestamp ? formatDateTime(latestActivityTimestamp) : 'No activity yet',
          note: 'Your most recent report, chat, or consultation milestone.',
        },
      ]
    : [];

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Activity</p>
            <h1 className={styles.title}>Your patient journey activity</h1>
            <p className={styles.body}>
              Review how your journey has unfolded across assessments, reports,
              Saheli chats, and doctor consultations in one place.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/patient">
              Back to dashboard
            </Link>
            <Link className={styles.secondaryAction} href="/saheli-session">
              Start new assessment
            </Link>
          </div>
        </section>

        {loading ? (
          <PortalLoadingState
            title="Loading activity"
            body="Pulling together your latest reports, chats, and consultation milestones."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Activity issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            {summaryCards.length > 0 ? (
              <section className={styles.summaryCardGrid}>
                {summaryCards.map((card) => (
                  <article key={card.label} className={styles.summaryMetricCard}>
                    <p className={styles.kicker}>{card.label}</p>
                    <h2 className={styles.summaryMetricValue}>{card.value}</h2>
                    <p className={styles.sectionBody}>{card.note}</p>
                  </article>
                ))}
              </section>
            ) : null}

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>History</p>
                  <h2 className={styles.sectionTitle}>Grouped activity history</h2>
                </div>
                <span className={styles.countPill}>{activity.total}</span>
              </div>

              <div className={styles.filterRow}>
                {(['all', 'reports', 'chats', 'consultations'] as PatientActivityFilter[]).map(
                  (filter) => (
                    <button
                      key={filter}
                      className={`${styles.filterChip} ${
                        activityFilter === filter ? styles.filterChipActive : ''
                      }`.trim()}
                      type="button"
                      onClick={() => {
                        setActivityFilter(filter);
                      }}
                    >
                      {getFilterLabel(filter)}
                    </button>
                  )
                )}
              </div>

              {groupedActivity.length > 0 ? (
                <div className={styles.groupedHistory}>
                  {groupedActivity.map((group, index) => (
                    <details
                      key={group.label}
                      className={styles.historyGroup}
                      open={index < 2}
                    >
                      <summary className={styles.historyGroupSummary}>
                        <div>
                          <p className={styles.timelineTitle}>{group.label}</p>
                          <p className={styles.timelineMeta}>
                            {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                          </p>
                        </div>
                        <span className={styles.countPill}>{group.items.length}</span>
                      </summary>

                      <div className={styles.timeline}>
                        {group.items.map((event) => (
                          <Link key={event.id} className={styles.timelineItem} href={event.href}>
                            <span className={styles.timelineLabel}>
                              {getTimelineLabel(event)}
                            </span>
                            <div>
                              <p className={styles.timelineTitle}>{event.title}</p>
                              <p className={styles.timelineMeta}>
                                {formatDateTime(event.timestamp)}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              ) : (
                <PortalEmptyState
                  title="Your recent activity is still empty"
                  body="Activity will start collecting here as you move through check-ins, reports, chats, and consultations."
                  primaryHref="/saheli-session"
                  primaryLabel="Begin journey"
                />
              )}

              {activity.hasMore ? (
                <div className={styles.sectionFooter}>
                  <button
                    className={styles.inlineButton}
                    type="button"
                    onClick={() => {
                      void activity.loadMore();
                    }}
                    disabled={activity.loadingMore}
                  >
                    {activity.loadingMore ? 'Loading more...' : 'Show more activity'}
                  </button>
                </div>
              ) : null}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
