"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import styles from "@/src/features/admin/components/AdminSurface.module.css";
import { buildAdminAuthHref } from "@/src/shared/lib/authRouting";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";
import type {
  PaginatedSystemHealthIssueResponse,
  SystemHealthIssueRecord,
} from "@/src/features/admin/lib/dashboard";

function parsePage(value: string | null): number {
  const parsedValue = Number.parseInt(value ?? "1", 10);

  if (!Number.isFinite(parsedValue) || parsedValue < 1) {
    return 1;
  }

  return parsedValue;
}

function formatIssueTimestamp(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function getStatusLabel(status: SystemHealthIssueRecord["status"]): string {
  switch (status) {
    case "healthy":
      return "Healthy";
    case "watch":
      return "Needs attention";
    case "degraded":
      return "Degraded";
    default:
      return "Needs attention";
  }
}

type AdminSystemHealthIssuesPageProps = {
  initialIssuesPage?: PaginatedSystemHealthIssueResponse | null;
};

export default function AdminSystemHealthIssuesPage({
  initialIssuesPage = null,
}: AdminSystemHealthIssuesPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = parsePage(searchParams.get("page"));
  const initialMatches = initialIssuesPage?.page === page;
  const [response, setResponse] = useState<PaginatedSystemHealthIssueResponse | null>(
    initialMatches ? initialIssuesPage : null
  );
  const [loading, setLoading] = useState(!initialMatches);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadIssues() {
      if (initialMatches && initialIssuesPage) {
        setResponse(initialIssuesPage);
        setLoading(false);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const nextResponse =
          await clientAuthedFetchJson<PaginatedSystemHealthIssueResponse>(
            `/api/admin/system-health/issues?page=${page}`,
            {
              onMissingSession: () => {
                router.replace(buildAdminAuthHref(`/admin/system-health/issues?page=${page}`));
              },
              defaultErrorMessage: "Failed to load system health issues.",
            }
          );

        if (!active) {
          return;
        }

        setResponse(nextResponse);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading system health issues."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadIssues();

    return () => {
      active = false;
    };
  }, [initialIssuesPage, initialMatches, page, router]);

  const issues = response?.issues ?? [];

  return (
    <div className={styles.dashboardContent}>
      <section className={styles.workspaceSection}>
        <div className={styles.workspacePanel}>
          <div className={styles.workspaceIntro}>
            <div>
              <p className={styles.workspaceEyebrow}>System health</p>
              <h3 className={styles.workspaceTitle}>Issue history</h3>
              <p className={styles.workspaceDescription}>
                Review the latest monitored warnings and critical incidents across
                core platform journeys. This view loads 20 issue entries per page
                from compact hourly aggregates.
              </p>
            </div>
            <Link href="/admin" className={styles.secondaryButton}>
              Back to dashboard
            </Link>
          </div>

          {error ? (
            <div className={styles.errorCard}>
              <p>{error}</p>
            </div>
          ) : null}

          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h4 className={styles.cardTitle}>All issues</h4>
                <p className={styles.cardSubtitle}>
                  {loading && !response
                    ? "Loading the latest system health issue history."
                    : `Page ${response?.page ?? page} · ${issues.length} issues shown`}
                </p>
              </div>
              <span className={styles.systemHealthPanelMeta}>20 per page</span>
            </div>

            {loading && !response ? (
              <p className={styles.loadingCopy}>Loading monitored issue history.</p>
            ) : issues.length > 0 ? (
              <>
                <div className={styles.issueHistoryList}>
                  {issues.map((issue) => (
                    <article key={issue.id} className={styles.issueHistoryItem}>
                      <div className={styles.issueHistoryHeader}>
                        <div>
                          <p className={styles.issueHistoryArea}>{issue.label}</p>
                          <h5 className={styles.issueHistoryTitle}>{issue.title}</h5>
                        </div>
                        <span
                          className={`${styles.healthBadge} ${
                            styles[`health-${issue.status}`] ?? ""
                          }`}
                        >
                          {getStatusLabel(issue.status)}
                        </span>
                      </div>
                      <p className={styles.issueHistoryDetail}>{issue.detail}</p>
                      <p className={styles.issueHistoryMeta}>
                        {formatIssueTimestamp(issue.occurredAt)}
                      </p>
                    </article>
                  ))}
                </div>

                <div className={styles.issueHistoryPagination}>
                  <p className={styles.systemHealthPanelMeta}>
                    Page {response?.page ?? page}
                  </p>
                  <div className={styles.systemHealthPanelActions}>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      disabled={loading || page <= 1}
                      onClick={() => {
                        const nextPage = Math.max(1, page - 1);
                        router.replace(
                          nextPage === 1
                            ? "/admin/system-health/issues"
                            : `/admin/system-health/issues?page=${nextPage}`,
                          { scroll: false }
                        );
                      }}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      disabled={loading || !response?.hasMore}
                      onClick={() => {
                        router.replace(
                          `/admin/system-health/issues?page=${page + 1}`,
                          { scroll: false }
                        );
                      }}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <p className={styles.systemHealthEmpty}>
                No warnings or critical issues have been recorded in the current
                monitoring history.
              </p>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}
