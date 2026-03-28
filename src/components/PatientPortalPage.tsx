'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import styles from '@/src/components/PatientPortalPage.module.css';
import type {
  PatientDashboardAssessment,
  PatientDashboardAppointment,
  PatientDashboardChat,
  PatientDashboardData,
  PatientDashboardTimelineEvent,
} from '@/src/lib/patientPortal';

type DashboardApiResponse = PatientDashboardData | { error: string };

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

function getAssessmentStatusCopy(assessment: PatientDashboardAssessment): string {
  if (assessment.can_resume) {
    return 'Ready to resume';
  }

  if (assessment.completed_at) {
    return 'Completed';
  }

  return assessment.status.replace(/_/g, ' ');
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
    default:
      return 'Journey';
  }
}

function formatModeLabel(mode: string): string {
  switch (mode) {
    case 'voice':
      return 'Voice';
    case 'video':
      return 'Video';
    case 'chat':
      return 'Chat';
    case 'in_person':
      return 'In person';
    default:
      return mode;
  }
}

function formatAppointmentStatus(status: string): string {
  return status.replace(/_/g, ' ');
}

function isPastAppointment(appointment: PatientDashboardAppointment): boolean {
  if (['completed', 'cancelled', 'no_show'].includes(appointment.status)) {
    return true;
  }

  return new Date(appointment.starts_at).getTime() < Date.now();
}

function getChatTone(chat: PatientDashboardChat): string {
  if (chat.escalation_recommended) {
    return styles.chatCardElevated;
  }

  if (chat.severity === 'low') {
    return styles.chatCardGentle;
  }

  return '';
}

export default function PatientPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<PatientDashboardData | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace('/patient/auth?next=/patient');
          return;
        }

        const response = await fetch('/api/patient/dashboard', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const data = (await response.json()) as DashboardApiResponse;

        if (!active) {
          return;
        }

        if (!response.ok || 'error' in data) {
          throw new Error(
            'error' in data ? data.error : 'Failed to load your patient portal.'
          );
        }

        if (!data.profile_complete) {
          router.replace('/patient/auth?next=/patient');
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
            : 'Something went wrong while loading your patient portal.'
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
  }, [router]);

  const greeting = useMemo(() => {
    if (!dashboard?.user.full_name?.trim()) {
      return 'Welcome back';
    }

    return `Welcome back, ${dashboard.user.full_name.trim().split(' ')[0]}`;
  }, [dashboard]);

  const upcomingAppointments = useMemo(
    () =>
      (dashboard?.appointments ?? []).filter(
        (appointment) => !isPastAppointment(appointment)
      ),
    [dashboard]
  );

  const pastAppointments = useMemo(
    () =>
      (dashboard?.appointments ?? []).filter((appointment) => isPastAppointment(appointment)),
    [dashboard]
  );

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Patient Portal</p>
            <h1 className={styles.title}>{greeting}</h1>
            <p className={styles.body}>
              This is your SheHealy home for guided check-ins, Saheli conversations,
              summaries, and a clearer view of how your support journey is unfolding.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/saheli-session">
              Start new assessment
            </Link>
            <Link className={styles.secondaryAction} href="/patient/doctors">
              Browse doctors
            </Link>
            <Link className={styles.secondaryAction} href="/patient/auth">
              Manage account
            </Link>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading your portal</h2>
            <p className={styles.sectionBody}>
              Pulling together your recent assessments, chats, and support history.
            </p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Portal issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && dashboard ? (
          <>
            <section className={styles.grid}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Assessments</p>
                    <h2 className={styles.sectionTitle}>Recent check-ins</h2>
                  </div>
                  <span className={styles.countPill}>{dashboard.assessments.length}</span>
                </div>

                <div className={styles.stack}>
                  {dashboard.assessments.length > 0 ? (
                    dashboard.assessments.map((assessment) => (
                      <article key={assessment.id} className={styles.itemCard}>
                        <div className={styles.itemTop}>
                          <div>
                            <h3 className={styles.itemTitle}>
                              {assessment.completed_at
                                ? 'Assessment summary'
                                : 'Assessment in progress'}
                            </h3>
                            <p className={styles.itemMeta}>
                              {getAssessmentStatusCopy(assessment)} • {assessment.answer_count}{' '}
                              responses
                            </p>
                          </div>
                          <span className={styles.itemStamp}>
                            {formatDateTime(
                              assessment.last_activity_at ?? assessment.started_at
                            )}
                          </span>
                        </div>

                        <p className={styles.itemBody}>
                          {assessment.summary ??
                            'This session is still underway. Resume it to continue building your summary and next steps.'}
                        </p>

                        <div className={styles.inlineActions}>
                          {assessment.can_resume ? (
                            <Link
                              className={styles.inlineLink}
                              href={`/saheli-session?session_id=${assessment.id}`}
                            >
                              Resume session
                            </Link>
                          ) : (
                            <Link
                              className={styles.inlineLink}
                              href={`/patient/report?assessment_session_id=${assessment.id}`}
                            >
                              View report
                            </Link>
                          )}

                          {assessment.completed_at ? (
                            <Link
                              className={styles.inlineLinkMuted}
                              href={
                                assessment.chat_session_id
                                  ? `/chat?chat_session_id=${assessment.chat_session_id}`
                                  : `/chat?assessment_session_id=${assessment.id}`
                              }
                            >
                              Open Saheli chat
                            </Link>
                          ) : null}
                        </div>
                      </article>
                    ))
                  ) : (
                    <div className={styles.emptyCard}>
                      <p className={styles.emptyTitle}>No assessments yet</p>
                      <p className={styles.emptyBody}>
                        Start your first guided check-in to build your history and
                        reports here.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Saheli</p>
                    <h2 className={styles.sectionTitle}>Chat history</h2>
                  </div>
                  <span className={styles.countPill}>{dashboard.chats.length}</span>
                </div>

                <div className={styles.stack}>
                  {dashboard.chats.length > 0 ? (
                    dashboard.chats.map((chat) => (
                      <article
                        key={chat.id}
                        className={`${styles.itemCard} ${getChatTone(chat)}`.trim()}
                      >
                        <div className={styles.itemTop}>
                          <div>
                            <h3 className={styles.itemTitle}>{chat.title}</h3>
                            <p className={styles.itemMeta}>
                              {chat.severity
                                ? `Risk signal: ${chat.severity}`
                                : 'Supportive conversation'}{' '}
                              {chat.escalation_recommended ? '• Follow-up advised' : ''}
                            </p>
                          </div>
                          <span className={styles.itemStamp}>
                            {formatDateTime(chat.last_message_at ?? chat.created_at)}
                          </span>
                        </div>

                        <p className={styles.itemBody}>
                          {chat.preview ??
                            'This chat is ready for you to continue whenever you need support.'}
                        </p>

                        <div className={styles.inlineActions}>
                          <Link
                            className={styles.inlineLink}
                            href={`/chat?chat_session_id=${chat.id}`}
                          >
                            Continue chat
                          </Link>
                        </div>
                      </article>
                    ))
                  ) : (
                    <div className={styles.emptyCard}>
                      <p className={styles.emptyTitle}>No chat sessions yet</p>
                      <p className={styles.emptyBody}>
                        Once you complete an assessment, Saheli conversations will
                        appear here for easy follow-up.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className={styles.secondaryGrid}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Journey</p>
                    <h2 className={styles.sectionTitle}>Health timeline</h2>
                  </div>
                </div>

                <div className={styles.timeline}>
                  {dashboard.timeline.length > 0 ? (
                    dashboard.timeline.map((event) => (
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
                    ))
                  ) : (
                    <div className={styles.emptyCard}>
                      <p className={styles.emptyTitle}>Your timeline is still empty</p>
                      <p className={styles.emptyBody}>
                        Activity will start collecting here as you move through
                        assessments and chats.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Consultations</p>
                    <h2 className={styles.sectionTitle}>Upcoming support</h2>
                  </div>
                  <span className={styles.countPill}>{upcomingAppointments.length}</span>
                </div>

                <div className={styles.stack}>
                  {upcomingAppointments.length > 0 ? (
                    upcomingAppointments.map((appointment) => (
                      <article key={appointment.id} className={styles.itemCard}>
                        <div className={styles.itemTop}>
                          <div>
                            <h3 className={styles.itemTitle}>{appointment.doctor_name}</h3>
                            <p className={styles.itemMeta}>
                              {appointment.doctor_title} •{' '}
                              {formatModeLabel(appointment.consultation_mode)} •{' '}
                              {formatAppointmentStatus(appointment.status)}
                            </p>
                          </div>
                          <span className={styles.itemStamp}>
                            {formatDateTime(appointment.starts_at)}
                          </span>
                        </div>
                        <p className={styles.itemBody}>
                          {appointment.booking_notes?.trim()
                            ? appointment.booking_notes
                            : 'Your consultation has been reserved. Booking details are now stored in your patient portal.'}
                        </p>
                        <div className={styles.inlineActions}>
                          <Link
                            className={styles.inlineLink}
                            href={`/patient/consultations/${appointment.id}`}
                          >
                            View details
                          </Link>
                          <Link
                            className={styles.inlineLinkMuted}
                            href={
                              appointment.doctor_slug
                                ? `/patient/doctors/${appointment.doctor_slug}`
                                : '/patient/doctors'
                            }
                          >
                            View doctor
                          </Link>
                        </div>
                      </article>
                    ))
                  ) : (
                    <div className={styles.emptyCard}>
                      <p className={styles.emptyTitle}>No consultations booked yet</p>
                      <p className={styles.emptyBody}>
                        Browse doctors, choose a slot, and your appointment will show up
                        here automatically.
                      </p>
                      <div className={styles.inlineActions}>
                        <Link className={styles.inlineLink} href="/patient/doctors">
                          Browse doctors
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <div className={styles.historyBlock}>
                  <div className={styles.subsectionHeader}>
                    <div>
                      <p className={styles.kicker}>History</p>
                      <h3 className={styles.subsectionTitle}>Past consultations</h3>
                    </div>
                    <span className={styles.countPill}>{pastAppointments.length}</span>
                  </div>

                  <div className={styles.stack}>
                    {pastAppointments.length > 0 ? (
                      pastAppointments.map((appointment) => (
                        <article key={appointment.id} className={styles.itemCard}>
                          <div className={styles.itemTop}>
                            <div>
                              <h3 className={styles.itemTitle}>{appointment.doctor_name}</h3>
                              <p className={styles.itemMeta}>
                                {appointment.doctor_title} •{' '}
                                {formatModeLabel(appointment.consultation_mode)} •{' '}
                                {formatAppointmentStatus(appointment.status)}
                              </p>
                            </div>
                            <span className={styles.itemStamp}>
                              {formatDateTime(appointment.starts_at)}
                            </span>
                          </div>
                          <p className={styles.itemBody}>
                            {appointment.booking_notes?.trim()
                              ? appointment.booking_notes
                              : 'This consultation is part of your support history and stays here for quick reference.'}
                          </p>
                          <div className={styles.inlineActions}>
                            <Link
                              className={styles.inlineLink}
                              href={`/patient/consultations/${appointment.id}`}
                            >
                              View details
                            </Link>
                            <Link
                              className={styles.inlineLinkMuted}
                              href={
                                appointment.doctor_slug
                                  ? `/patient/doctors/${appointment.doctor_slug}`
                                  : '/patient/doctors'
                              }
                            >
                              View doctor
                            </Link>
                          </div>
                        </article>
                      ))
                    ) : (
                      <div className={styles.emptyCard}>
                        <p className={styles.emptyTitle}>No past consultations yet</p>
                        <p className={styles.emptyBody}>
                          Completed, cancelled, and older consultations will collect
                          here as your care history grows.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
