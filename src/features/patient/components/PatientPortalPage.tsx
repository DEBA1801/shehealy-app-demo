'use client';

import Link from 'next/link';
import styles from '@/src/features/patient/components/PatientPortalPage.module.css';
import {
  PortalEmptyState,
  PortalLoadingState,
} from '@/src/features/patient/components/PatientPortalStates';
import type {
  PatientDashboardAssessment,
  PatientDashboardAppointment,
  PatientDashboardChat,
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

function getAssessmentStatusCopy(assessment: PatientDashboardAssessment): string {
  if (assessment.can_resume) {
    return 'Ready to resume';
  }

  if (assessment.completed_at) {
    return 'Completed';
  }

  return assessment.status.replace(/_/g, ' ');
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
  const { loading, error, dashboard } = usePatientDashboardData('/patient');

  const greeting = !dashboard?.user.full_name?.trim()
    ? 'Welcome back'
    : `Welcome back, ${dashboard.user.full_name.trim().split(' ')[0]}`;
  const recentAssessmentPreview = dashboard?.recent_assessments.slice(0, 1) ?? [];
  const recentChatPreview = dashboard?.recent_chats.slice(0, 2) ?? [];

  const upcomingAppointments = usePatientPaginatedCollection<PatientDashboardAppointment>({
    endpoint: '/api/patient/appointments',
    nextPath: '/patient',
    limit: 20,
    query: { bucket: 'upcoming' },
    initialData: dashboard
      ? dashboard.counts.upcoming_appointments <= dashboard.upcoming_appointments.length
        ? {
            items: dashboard.upcoming_appointments,
            total: dashboard.counts.upcoming_appointments,
            has_more: dashboard.upcoming_appointments_has_more,
            next_offset: dashboard.upcoming_appointments_has_more
              ? dashboard.upcoming_appointments.length
              : null,
          }
        : undefined
      : undefined,
    enabled: !loading && !error && Boolean(dashboard),
  });

  const pastAppointments = usePatientPaginatedCollection<PatientDashboardAppointment>({
    endpoint: '/api/patient/appointments',
    nextPath: '/patient',
    limit: 20,
    query: { bucket: 'past' },
    initialData: dashboard
      ? dashboard.counts.past_appointments <= dashboard.past_appointments_preview.length
        ? {
            items: dashboard.past_appointments_preview,
            total: dashboard.counts.past_appointments,
            has_more: dashboard.past_appointments_has_more,
            next_offset: dashboard.past_appointments_has_more
              ? dashboard.past_appointments_preview.length
              : null,
          }
        : undefined
      : undefined,
    enabled: !loading && !error && Boolean(dashboard),
  });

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
          </div>
        </section>

        {loading ? (
          <PortalLoadingState
            title="Loading your portal"
            body="Pulling together your recent assessments, chats, and support history."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Portal issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && dashboard ? (
          <>
            <section className={styles.appointmentStrip}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Appointments</p>
                  <h2 className={styles.sectionTitle}>Upcoming support at a glance</h2>
                </div>
                <span className={styles.countPill}>{dashboard.counts.upcoming_appointments}</span>
              </div>

              {upcomingAppointments.items.length > 0 ? (
                <div className={styles.appointmentPreviewScroller}>
                  <div className={styles.appointmentPreviewRow}>
                    {upcomingAppointments.items.map((appointment, index) => (
                    <article key={appointment.id} className={styles.appointmentPreviewCard}>
                      <p className={styles.previewEyebrow}>
                        {index === 0 ? 'Next up' : `Coming up ${index + 1}`}
                      </p>
                      <h3 className={styles.itemTitle}>{appointment.doctor_name}</h3>
                      <p className={styles.itemMeta}>
                        {formatModeLabel(appointment.consultation_mode)} •{' '}
                        {formatAppointmentStatus(appointment.status)}
                      </p>
                      <p className={styles.previewTimestamp}>
                        {formatDateTime(appointment.starts_at)}
                      </p>
                      <div className={styles.inlineActions}>
                        <Link
                          className={styles.inlineLink}
                          scroll
                          href={`/patient/consultations/${appointment.id}`}
                        >
                          View details
                        </Link>
                      </div>
                    </article>
                    ))}
                  </div>
                </div>
              ) : (
                <PortalEmptyState
                  title="No upcoming consultations"
                  body="When you book support with a doctor, your next sessions will appear here first."
                  primaryHref="/patient/doctors"
                  primaryLabel="Browse doctors"
                />
              )}

              {upcomingAppointments.hasMore ? (
                <div className={styles.sectionFooter}>
                  <button
                    className={styles.inlineButton}
                    type="button"
                    onClick={() => {
                      void upcomingAppointments.loadMore();
                    }}
                    disabled={upcomingAppointments.loadingMore}
                  >
                    {upcomingAppointments.loadingMore
                      ? 'Loading more...'
                      : 'Show more appointments'}
                  </button>
                </div>
              ) : null}
            </section>

            <section className={styles.grid}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Assessments</p>
                    <h2 className={styles.sectionTitle}>Recent check-ins</h2>
                  </div>
                  <div className={styles.sectionActions}>
                    <span className={styles.countPill}>{dashboard.counts.assessments}</span>
                    <Link className={styles.inlineLinkMuted} href="/patient/reports">
                      View all reports
                    </Link>
                  </div>
                </div>

                <div className={styles.stack}>
                  {recentAssessmentPreview.length > 0 ? (
                    recentAssessmentPreview.map((assessment) => (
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
                    <PortalEmptyState
                      title="No assessments yet"
                      body="Start your first guided check-in to build your history, reports, and next-step guidance here."
                      primaryHref="/saheli-session"
                      primaryLabel="Start assessment"
                    />
                  )}
                </div>
              </div>

              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Saheli</p>
                    <h2 className={styles.sectionTitle}>Recent chats</h2>
                  </div>
                  <div className={styles.sectionActions}>
                    <span className={styles.countPill}>{dashboard.counts.chats}</span>
                    <Link className={styles.inlineLinkMuted} href="/patient/chats">
                      View all chats
                    </Link>
                  </div>
                </div>

                <div className={styles.stack}>
                  {recentChatPreview.length > 0 ? (
                    recentChatPreview.map((chat) => (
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
                    <PortalEmptyState
                      title="No chat sessions yet"
                      body="Complete a guided check-in first, and your Saheli conversations will start collecting here for easy follow-up."
                      primaryHref="/saheli-session"
                      primaryLabel="Start check-in"
                      secondaryHref="/patient/reports"
                      secondaryLabel="View reports"
                    />
                  )}
                </div>
              </div>
            </section>

            <section id="consultations" className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Consultations</p>
                    <h2 className={styles.sectionTitle}>Consultation previews</h2>
                  </div>
                  <span className={styles.countPill}>{dashboard.counts.appointments}</span>
                </div>

                <div className={styles.stack}>
                  {upcomingAppointments.items.length > 0 ? (
                    upcomingAppointments.items.map((appointment) => (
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
                            scroll
                            href={`/patient/consultations/${appointment.id}`}
                          >
                            View details
                          </Link>
                          <Link
                            className={styles.inlineLinkMuted}
                            scroll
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
                    <PortalEmptyState
                      title="No consultations booked yet"
                      body="Browse doctors, choose a slot, and your upcoming support sessions will appear here automatically."
                      primaryHref="/patient/doctors"
                      primaryLabel="Browse doctors"
                      secondaryHref="/patient/reports"
                      secondaryLabel="Open reports"
                    />
                  )}
                </div>

                {upcomingAppointments.hasMore ? (
                  <div className={styles.sectionFooter}>
                    <button
                      className={styles.inlineButton}
                      type="button"
                      onClick={() => {
                        void upcomingAppointments.loadMore();
                      }}
                      disabled={upcomingAppointments.loadingMore}
                    >
                      {upcomingAppointments.loadingMore
                        ? 'Loading more...'
                        : 'Show more upcoming appointments'}
                    </button>
                  </div>
                ) : null}

                <div className={styles.historyBlock}>
                  <div className={styles.subsectionHeader}>
                    <div>
                      <p className={styles.kicker}>History</p>
                      <h3 className={styles.subsectionTitle}>Past consultations</h3>
                    </div>
                    <span className={styles.countPill}>{dashboard.counts.past_appointments}</span>
                  </div>

                  <div className={styles.stack}>
                    {pastAppointments.items.length > 0 ? (
                      pastAppointments.items.map((appointment) => (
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
                              scroll
                              href={`/patient/consultations/${appointment.id}`}
                            >
                              View details
                            </Link>
                            <Link
                              className={styles.inlineLinkMuted}
                              scroll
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
                      <PortalEmptyState
                        title="No past consultations yet"
                        body="Completed, cancelled, and older consultations will collect here as your care history grows."
                        primaryHref="/patient/doctors"
                        primaryLabel="Book first consultation"
                      />
                    )}
                  </div>

                  {pastAppointments.hasMore ? (
                    <div className={styles.sectionFooter}>
                      <button
                        className={styles.inlineButton}
                        type="button"
                        onClick={() => {
                          void pastAppointments.loadMore();
                        }}
                        disabled={pastAppointments.loadingMore}
                      >
                        {pastAppointments.loadingMore
                          ? 'Loading more...'
                          : 'Show more past consultations'}
                      </button>
                    </div>
                  ) : null}
                </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
