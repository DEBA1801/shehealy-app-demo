'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import type {
  DoctorWorkQueueItem,
  DoctorWorkQueuePriority,
  DoctorWorkQueueResponse,
  DoctorWorkQueueSection,
  DoctorWorkQueueSectionId,
} from '@/src/features/doctor/lib/doctorPortal';

type DoctorWorkQueueApiResponse = DoctorWorkQueueResponse | { error: string };

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return 'Not scheduled';
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Not scheduled';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatPriorityLabel(priority: DoctorWorkQueuePriority): string {
  switch (priority) {
    case 'urgent':
      return 'Urgent';
    case 'high':
      return 'High priority';
    case 'medium':
      return 'Medium priority';
    case 'low':
      return 'Low priority';
    default:
      return 'Queue item';
  }
}

function getPriorityClassName(priority: DoctorWorkQueuePriority): string {
  switch (priority) {
    case 'urgent':
      return styles.statusNeedsChanges;
    case 'high':
      return styles.statusPending;
    case 'medium':
      return styles.statusApproved;
    case 'low':
      return styles.statusApproved;
    default:
      return styles.statusPending;
  }
}

function formatCareStatusLabel(status: DoctorWorkQueueItem['care_status']): string {
  switch (status) {
    case 'new_patient':
      return 'New patient';
    case 'ongoing_care':
      return 'Ongoing care';
    case 'high_attention':
      return 'High attention';
    case 'awaiting_response':
      return 'Awaiting response';
    case 'completed_care':
      return 'Completed care';
    default:
      return 'Patient status';
  }
}

function getActionLabel(sectionId: DoctorWorkQueueSectionId, item: DoctorWorkQueueItem): string {
  if (item.appointment_id) {
    return 'Open consultation';
  }

  if (sectionId === 'due_follow_ups') {
    return 'Review patient';
  }

  return 'See patient context';
}

function getEmptyStateCopy(sectionId: DoctorWorkQueueSectionId): {
  title: string;
  body: string;
} {
  switch (sectionId) {
    case 'urgent_attention':
      return {
        title: 'No urgent patients right now',
        body: 'Escalated or high-attention cases will appear here first.',
      };
    case 'due_follow_ups':
      return {
        title: 'No follow-ups due',
        body: 'Review deadlines and overdue follow-up tasks will appear here.',
      };
    case 'pending_consultation_notes':
      return {
        title: 'No consultation notes pending',
        body: 'Completed consultations that still need structured documentation will show up here.',
      };
    case 'upcoming_today':
      return {
        title: 'No more consultations scheduled today',
        body: 'Requested or confirmed appointments later today will appear here.',
      };
    default:
      return {
        title: 'Queue is clear',
        body: 'New doctor workflow items will show up here.',
      };
  }
}

function renderQueueItem(section: DoctorWorkQueueSection, item: DoctorWorkQueueItem) {
  return (
    <article key={item.id} className={styles.itemCard}>
      <div className={styles.itemTop}>
        <div>
          <h3 className={styles.itemTitle}>{item.title}</h3>
          <p className={styles.itemMeta}>{item.reason}</p>
        </div>
        <div className={styles.tagRow}>
          <span className={`${styles.statusBadge} ${getPriorityClassName(item.priority)}`.trim()}>
            {formatPriorityLabel(item.priority)}
          </span>
          <span className={styles.tag}>{formatCareStatusLabel(item.care_status)}</span>
        </div>
      </div>

      <div className={styles.detailListCompact}>
        <div className={styles.detailRowCompact}>
          <span className={styles.detailLabel}>Patient</span>
          <span className={styles.detailValue}>{item.patient_name}</span>
        </div>
        <div className={styles.detailRowCompact}>
          <span className={styles.detailLabel}>Due</span>
          <span className={styles.detailValue}>{formatDateTime(item.due_at)}</span>
        </div>
        <div className={styles.detailRowCompact}>
          <span className={styles.detailLabel}>Workflow</span>
          <span className={styles.detailValue}>
            {item.open_follow_up_count} open follow-up
            {item.open_follow_up_count === 1 ? '' : 's'} • {item.due_follow_up_count} due
          </span>
        </div>
        <div className={styles.detailRowCompact}>
          <span className={styles.detailLabel}>Last contact</span>
          <span className={styles.detailValue}>{formatDateTime(item.last_contact_at)}</span>
        </div>
      </div>

      {item.latest_chat_escalation || item.latest_chat_severity ? (
        <div className={styles.tagRow}>
          {item.latest_chat_escalation ? (
            <span className={`${styles.tag} ${styles.warningTag}`.trim()}>
              Saheli escalation
            </span>
          ) : null}
          {item.latest_chat_severity ? (
            <span className={styles.tag}>Chat severity {item.latest_chat_severity}</span>
          ) : null}
        </div>
      ) : null}

      <div className={styles.inlineActions}>
        <Link className={styles.inlineLink} href={item.href}>
          {getActionLabel(section.id, item)}
        </Link>
        <Link className={styles.inlineLinkMuted} href="/doctor/patients">
          Patient roster
        </Link>
      </div>
    </article>
  );
}

export default function DoctorWorkQueuePage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<DoctorWorkQueueResponse | null>(null);

  useEffect(() => {
    let active = true;

    async function loadQueue() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          window.location.href = '/auth?type=doctor&next=%2Fdoctor%2Fwork-queue';
          return;
        }

        const response = await fetch('/api/doctor/work-queue', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        const data = (await response.json()) as DoctorWorkQueueApiResponse;

        if (!active) {
          return;
        }

        if (!response.ok || 'error' in data) {
          throw new Error('error' in data ? data.error : 'Failed to load the doctor work queue.');
        }

        setQueue(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the doctor work queue.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadQueue();

    return () => {
      active = false;
    };
  }, []);

  const totalItems = useMemo(
    () =>
      queue?.sections.reduce((count, section) => count + section.items.length, 0) ?? 0,
    [queue]
  );

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={`${styles.hero} ${styles.dashboardHero}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Work queue</p>
            <div className={styles.heroHeader}>
              <div className={styles.heroTitleBlock}>
                <h1 className={`${styles.title} ${styles.dashboardTitle}`}>
                  Doctor work queue
                </h1>
                <p className={`${styles.body} ${styles.dashboardBody}`}>
                  See who needs attention first, what follow-ups are overdue, and which
                  consultations still need documentation.
                </p>
              </div>
              <div className={styles.dashboardActions}>
                <Link className={styles.secondaryAction} href="/doctor/patients">
                  View patient roster
                </Link>
              </div>
            </div>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading work queue</h2>
            <p className={styles.sectionBody}>
              Pulling together your urgent patients, due follow-ups, and consultation tasks.
            </p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Work queue issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && queue ? (
          <>
            <section className={styles.utilityBand}>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Urgent attention</span>
                <span className={styles.utilityValue}>
                  {queue.summary.urgent_attention_count}
                </span>
                <p className={styles.utilityMeta}>Escalated or high-attention patients.</p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Due follow-ups</span>
                <span className={styles.utilityValue}>
                  {queue.summary.due_follow_ups_count}
                </span>
                <p className={styles.utilityMeta}>Overdue follow-up tasks and review dates.</p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Pending notes</span>
                <span className={styles.utilityValue}>
                  {queue.summary.pending_consultation_notes_count}
                </span>
                <p className={styles.utilityMeta}>Consultations still missing documentation.</p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Upcoming today</span>
                <span className={styles.utilityValue}>
                  {queue.summary.upcoming_today_count}
                </span>
                <p className={styles.utilityMeta}>Scheduled consultations still ahead today.</p>
              </article>
            </section>

            {totalItems === 0 ? (
              <section className={styles.infoCard}>
                <h2 className={styles.sectionTitle}>Queue is clear</h2>
                <p className={styles.sectionBody}>
                  There are no urgent patients, overdue follow-ups, pending consultation
                  notes, or upcoming consultations left in today&apos;s queue.
                </p>
              </section>
            ) : null}

            <section className={styles.twoColumnGrid}>
              {queue.sections.map((section) => {
                const emptyState = getEmptyStateCopy(section.id);

                return (
                  <article key={section.id} className={`${styles.panel} ${styles.workflowPanel}`}>
                    <div className={styles.panelHeader}>
                      <div>
                        <p className={styles.kicker}>Doctor workflow</p>
                        <h2 className={styles.sectionTitle}>{section.title}</h2>
                        <p className={styles.sectionBody}>{section.description}</p>
                      </div>
                    </div>

                    <div className={styles.stack}>
                      {section.items.length > 0 ? (
                        section.items.map((item) => renderQueueItem(section, item))
                      ) : (
                        <article className={styles.emptyWorkflowItem}>
                          <p className={styles.itemTitle}>{emptyState.title}</p>
                          <p className={styles.itemMeta}>{emptyState.body}</p>
                        </article>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
