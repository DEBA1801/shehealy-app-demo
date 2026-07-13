"use client";

import Link from "next/link";

import styles from "@/src/features/healie/components/HealiePortalPage.module.css";
import {
  PortalEmptyState,
  PortalLoadingState,
} from "@/src/features/healie/components/HealiePortalStates";
import type {
  HealieDashboardAssessment,
  HealiePaginatedCollection,
} from "@/src/features/healie/lib/healiePortal";
import { useHealiePaginatedCollection } from "@/src/features/healie/hooks";

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getAssessmentStatusCopy(
  assessment: HealieDashboardAssessment,
): string {
  if (assessment.can_resume) {
    return "Ready to resume";
  }

  if (assessment.completed_at) {
    return "Completed";
  }

  return assessment.status.replace(/_/g, " ");
}

type HealieReportsIndexPageProps = {
  initialCompletedReports?: HealiePaginatedCollection<HealieDashboardAssessment> | null;
  initialInProgressAssessments?: HealiePaginatedCollection<HealieDashboardAssessment> | null;
};

export default function HealieReportsIndexPage({
  initialCompletedReports = null,
  initialInProgressAssessments = null,
}: HealieReportsIndexPageProps) {
  const completedReports =
    useHealiePaginatedCollection<HealieDashboardAssessment>({
      endpoint: "/api/healie/assessments",
      nextPath: "/healie/reports",
      limit: 6,
      query: {
        status: "completed",
      },
      initialData: initialCompletedReports ?? undefined,
      skipInitialFetchWhenSeeded: true,
    });
  const inProgressAssessments =
    useHealiePaginatedCollection<HealieDashboardAssessment>({
      endpoint: "/api/healie/assessments",
      nextPath: "/healie/reports",
      limit: 6,
      query: {
        status: "active",
      },
      initialData: initialInProgressAssessments ?? undefined,
      skipInitialFetchWhenSeeded: true,
    });
  const loading = completedReports.loading || inProgressAssessments.loading;
  const error = completedReports.error ?? inProgressAssessments.error;

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={`${styles.hero} ${styles.dashboardHeroClean}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Reports</p>
            <h1 className={styles.title}>
              Assessment reports and check-in history
            </h1>
            <p className={styles.body}>
              Browse completed summaries, revisit unfinished check-ins, and jump
              back into Eiva whenever you want to keep the conversation moving.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/eiva-session">
              Start new assessment
            </Link>
            <Link className={styles.secondaryAction} href="/healie">
              Back to dashboard
            </Link>
          </div>
        </section>

        {loading ? (
          <PortalLoadingState
            title="Loading reports"
            body="Pulling together your completed summaries and active check-ins."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Reports issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Completed</p>
                  <h2 className={styles.sectionTitle}>Saved reports</h2>
                </div>
                <span className={styles.countPill}>
                  {completedReports.total}
                </span>
              </div>

              <div className={styles.stack}>
                {completedReports.items.length > 0 ? (
                  completedReports.items.map((assessment) => (
                    <article key={assessment.id} className={styles.itemCard}>
                      <div className={styles.itemTop}>
                        <div className={styles.cardHeaderWithStatus}>
                          <div className={styles.cardStatusIndicatorWrap}>
                            <span className={styles.completedIndicator} />
                            <h3 className={styles.itemTitle}>
                              Assessment summary
                            </h3>
                          </div>
                          <p className={styles.itemMeta}>
                            {getAssessmentStatusCopy(assessment)} •{" "}
                            {assessment.answer_count} responses
                          </p>
                        </div>
                        <span className={styles.itemStamp}>
                          {formatDateTime(
                            assessment.completed_at ??
                              assessment.last_activity_at,
                          )}
                        </span>
                      </div>

                      <blockquote className={styles.itemSummaryQuote}>
                        <p className={styles.itemBody}>
                          {assessment.summary ??
                            "Your completed check-in summary will appear here once it is available."}
                        </p>
                      </blockquote>

                      <div className={styles.inlineActions}>
                        <Link
                          className={styles.inlineLink}
                          href={`/healie/report?assessment_session_id=${assessment.id}`}
                        >
                          Open report
                        </Link>
                        <Link
                          className={styles.inlineLinkMuted}
                          href={
                            assessment.chat_session_id
                              ? `/chat?chat_session_id=${assessment.chat_session_id}`
                              : `/chat?assessment_session_id=${assessment.id}`
                          }
                        >
                          Open Eiva chat
                        </Link>
                      </div>
                    </article>
                  ))
                ) : (
                  <PortalEmptyState
                    title="No completed reports yet"
                    body="Finish a guided check-in and your saved report history will start collecting here."
                    primaryHref="/Eiva-session"
                    primaryLabel="Start assessment"
                  />
                )}
              </div>

              {completedReports.hasMore ? (
                <div className={styles.sectionFooter}>
                  <button
                    className={styles.inlineButton}
                    type="button"
                    onClick={() => {
                      void completedReports.loadMore();
                    }}
                    disabled={completedReports.loadingMore}
                  >
                    {completedReports.loadingMore
                      ? "Loading more..."
                      : "Show more reports"}
                  </button>
                </div>
              ) : null}
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>In Progress</p>
                  <h2 className={styles.sectionTitle}>
                    Assessments you can resume
                  </h2>
                </div>
                <span className={styles.countPill}>
                  {inProgressAssessments.total}
                </span>
              </div>

              <div className={styles.stack}>
                {inProgressAssessments.items.length > 0 ? (
                  inProgressAssessments.items.map((assessment) => (
                    <article key={assessment.id} className={styles.itemCard}>
                      <div className={styles.itemTop}>
                        <div className={styles.cardHeaderWithStatus}>
                          <div className={styles.cardStatusIndicatorWrap}>
                            <span className={styles.pulsingIndicator} />
                            <h3 className={styles.itemTitle}>
                              Assessment in progress
                            </h3>
                          </div>
                          <p className={styles.itemMeta}>
                            {getAssessmentStatusCopy(assessment)} •{" "}
                            {assessment.answer_count} responses so far
                          </p>
                        </div>
                        <span className={styles.itemStamp}>
                          {formatDateTime(
                            assessment.last_activity_at ??
                              assessment.started_at,
                          )}
                        </span>
                      </div>

                      <blockquote className={styles.itemSummaryQuote}>
                        <p className={styles.itemBody}>
                          {assessment.summary ??
                            "Resume this check-in to complete your report and get the clearest next-step guidance."}
                        </p>
                      </blockquote>

                      <div className={styles.inlineActions}>
                        <Link
                          className={styles.inlineLink}
                          href={`/eiva-session?session_id=${assessment.id}`}
                        >
                          Resume assessment
                        </Link>
                      </div>
                    </article>
                  ))
                ) : (
                  <PortalEmptyState
                    title="No unfinished check-ins"
                    body="You do not have any active assessments waiting to be resumed right now."
                    primaryHref="/Eiva-session"
                    primaryLabel="Start new check-in"
                    secondaryHref="/healie/reports"
                    secondaryLabel="Refresh reports"
                  />
                )}
              </div>

              {inProgressAssessments.hasMore ? (
                <div className={styles.sectionFooter}>
                  <button
                    className={styles.inlineButton}
                    type="button"
                    onClick={() => {
                      void inProgressAssessments.loadMore();
                    }}
                    disabled={inProgressAssessments.loadingMore}
                  >
                    {inProgressAssessments.loadingMore
                      ? "Loading more..."
                      : "Show more active assessments"}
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
