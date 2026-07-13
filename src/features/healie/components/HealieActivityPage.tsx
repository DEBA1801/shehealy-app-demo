"use client";

import Link from "next/link";
import { useState } from "react";

import styles from "@/src/features/healie/components/HealiePortalPage.module.css";
import {
  PortalEmptyState,
  PortalLoadingState,
} from "@/src/features/healie/components/HealiePortalStates";
import type {
  HealieActivityFilter,
  HealieDashboardTimelineEvent,
  HealiePaginatedCollection,
} from "@/src/features/healie/lib/healiePortal";
import { useHealiePaginatedCollection } from "@/src/features/healie/hooks";

const ACTIVITY_FILTERS: HealieActivityFilter[] = [
  "all",
  "reports",
  "chats",
  "consultations",
];

function formatDateLabel(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(date);
}

function formatTimeLabel(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    timeStyle: "short",
  }).format(date);
}

function getTimelineLabel(event: HealieDashboardTimelineEvent): string {
  switch (event.kind) {
    case "assessment_started":
      return "Assessment";
    case "assessment_completed":
      return "Report";
    case "chat_started":
      return "Chat";
    case "chat_active":
      return "Follow-up";
    case "appointment_booked":
      return "Consultation";
    case "appointment_cancelled":
      return "Cancelled";
    default:
      return "Journey";
  }
}

function getActivityInitials(event: HealieDashboardTimelineEvent): string {
  switch (event.kind) {
    case "assessment_started":
      return "AS";
    case "assessment_completed":
      return "RP";
    case "chat_started":
      return "CH";
    case "chat_active":
      return "FU";
    case "appointment_booked":
      return "CN";
    case "appointment_cancelled":
      return "CX";
    default:
      return "JR";
  }
}

function getActivityMetaLabel(event: HealieDashboardTimelineEvent): string {
  switch (event.kind) {
    case "assessment_started":
      return "Guided check-in";
    case "assessment_completed":
      return "Assessment report";
    case "chat_started":
      return "Eiva support chat";
    case "chat_active":
      return "Eiva follow-up";
    case "appointment_booked":
      return "Healer consultation";
    case "appointment_cancelled":
      return "Consultation update";
    default:
      return "Healie journey";
  }
}

function getActivityStatusClassName(
  event: HealieDashboardTimelineEvent,
): string {
  switch (event.kind) {
    case "assessment_completed":
    case "chat_active":
      return styles.statusCompleted;
    case "chat_started":
      return styles.statusConfirmed;
    case "appointment_booked":
      return styles.statusPending;
    case "appointment_cancelled":
      return styles.statusCancelled;
    case "assessment_started":
    default:
      return styles.statusDefault;
  }
}

function getActivityActionLabel(event: HealieDashboardTimelineEvent): string {
  switch (event.kind) {
    case "assessment_started":
      return "Open check-in";
    case "assessment_completed":
      return "View report";
    case "chat_started":
    case "chat_active":
      return "Open chat";
    case "appointment_booked":
    case "appointment_cancelled":
      return "Consultation details";
    default:
      return "Open activity";
  }
}

function getFilterLabel(filter: HealieActivityFilter): string {
  switch (filter) {
    case "all":
      return "All";
    case "reports":
      return "Reports";
    case "chats":
      return "Chats";
    case "consultations":
      return "Consultations";
    default:
      return filter;
  }
}

function getFilterNoun(filter: HealieActivityFilter): string {
  switch (filter) {
    case "reports":
      return "report";
    case "chats":
      return "chat";
    case "consultations":
      return "consultation";
    default:
      return "saved";
  }
}

function getRelativeDateGroupLabel(
  dateString: string,
  now = new Date(),
): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Older";
  }

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfEventDay = new Date(date);
  startOfEventDay.setHours(0, 0, 0, 0);

  const dayDifference = Math.floor(
    (startOfToday.getTime() - startOfEventDay.getTime()) /
      (1000 * 60 * 60 * 24),
  );

  if (dayDifference === 0) {
    return "Today";
  }

  if (dayDifference > 0 && dayDifference < 7) {
    return "This week";
  }

  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth()
  ) {
    return "Earlier this month";
  }

  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(date);
}

type HealieActivityPageProps = {
  initialActivity?: HealiePaginatedCollection<HealieDashboardTimelineEvent> | null;
};

export default function HealieActivityPage({
  initialActivity = null,
}: HealieActivityPageProps) {
  const [activityFilter, setActivityFilter] =
    useState<HealieActivityFilter>("all");
  const activity = useHealiePaginatedCollection<HealieDashboardTimelineEvent>(
    {
      endpoint: "/api/healie/activity",
      nextPath: "/healie/activity",
      limit: 12,
      query: { type: activityFilter },
      initialData:
        activityFilter === "all" ? (initialActivity ?? undefined) : undefined,
      skipInitialFetchWhenSeeded: activityFilter === "all",
    },
  );
  const loading = activity.loading;
  const error = activity.error;

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={`${styles.hero} ${styles.dashboardHeroClean}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Activity</p>
            <h1 className={styles.title}>Your healie journey activity</h1>
            <p className={styles.body}>
              Review how your journey has unfolded across assessments, reports,
              Eiva chats, and healer consultations in one place.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/healie">
              Back to dashboard
            </Link>
            <Link className={styles.secondaryAction} href="/eiva-session">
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
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>History</p>
                  <h2 className={styles.sectionTitle}>Activity history</h2>
                  <p className={styles.sectionBody}>
                    Showing {activity.total}{" "}
                    {activityFilter === "all"
                      ? "saved milestones across your care journey."
                      : `${getFilterNoun(activityFilter)} milestone${
                          activity.total === 1 ? "" : "s"
                        } from your care journey.`}
                  </p>
                </div>
                <span className={styles.countPill}>{activity.total}</span>
              </div>

              <div
                className={styles.consultationTabRail}
                aria-label="Activity views"
              >
                {ACTIVITY_FILTERS.map((filter) => (
                  <button
                    key={filter}
                    className={`${styles.consultationTabButton} ${
                      activityFilter === filter
                        ? styles.consultationTabButtonActive
                        : ""
                    }`.trim()}
                    type="button"
                    onClick={() => {
                      setActivityFilter(filter);
                    }}
                    aria-pressed={activityFilter === filter}
                  >
                    <span>{getFilterLabel(filter)}</span>
                  </button>
                ))}
              </div>

              {activity.items.length > 0 ? (
                <div className={styles.consultationTableWrap}>
                  <table className={styles.consultationTable}>
                    <thead>
                      <tr>
                        <th>Activity</th>
                        <th>Date &amp; Time</th>
                        <th>Type</th>
                        <th>Period</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activity.items.map((event) => (
                        <tr key={event.id}>
                          <td>
                            <div className={styles.consultationIdentityCell}>
                              <span
                                className={styles.consultationAvatar}
                                aria-hidden="true"
                              >
                                {getActivityInitials(event)}
                              </span>
                              <div>
                                <p className={styles.consultationCellTitle}>
                                  {event.title}
                                </p>
                                <p className={styles.consultationCellMeta}>
                                  {getActivityMetaLabel(event)}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <p className={styles.consultationCellTitle}>
                              {formatDateLabel(event.timestamp)}
                            </p>
                            <p className={styles.consultationCellMeta}>
                              {formatTimeLabel(event.timestamp)}
                            </p>
                          </td>
                          <td>
                            <span
                              className={`${styles.statusBadge} ${getActivityStatusClassName(event)}`.trim()}
                            >
                              {getTimelineLabel(event)}
                            </span>
                          </td>
                          <td>
                            <span className={styles.modeBadge}>
                              {getRelativeDateGroupLabel(event.timestamp)}
                            </span>
                          </td>
                          <td>
                            <div className={styles.consultationRowActions}>
                              <Link
                                className={styles.consultationAction}
                                href={event.href}
                              >
                                {getActivityActionLabel(event)}
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <PortalEmptyState
                  title="Your recent activity is still empty"
                  body="Activity will start collecting here as you move through check-ins, reports, chats, and consultations."
                  primaryHref="/eiva-session"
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
                    {activity.loadingMore
                      ? "Loading more..."
                      : "Show more activity"}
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
