"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import styles from "@/src/features/patient/components/PatientReportPage.module.css";
import type { PatientAssessmentReport } from "@/src/features/patient/lib/patientPortal";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type PatientReportPageProps = {
  assessmentSessionId: string;
};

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

export default function PatientReportPage({
  assessmentSessionId,
}: PatientReportPageProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<PatientAssessmentReport | null>(null);

  const doctorBookingHref = `/patient/doctors?source=assessment-report&assessment_session_id=${encodeURIComponent(
    assessmentSessionId,
  )}`;

  useEffect(() => {
    let active = true;

    async function loadReport() {
      setLoading(true);
      setError(null);

      try {
        if (!assessmentSessionId.trim()) {
          throw new Error("No assessment report was selected.");
        }

        const data: PatientAssessmentReport = await clientAuthedFetchJson(
          `/api/patient/report?assessment_session_id=${encodeURIComponent(
            assessmentSessionId,
          )}`,
          {
            onMissingSession: () => {
              router.replace(
                `/auth?next=${encodeURIComponent(
                  `/patient/report?assessment_session_id=${assessmentSessionId}`,
                )}`,
              );
            },
            defaultErrorMessage: "Failed to load your assessment report.",
          },
        );

        if (!active) {
          return;
        }

        setReport(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading your report.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadReport();

    return () => {
      active = false;
    };
  }, [assessmentSessionId, router]);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Assessment Report</p>
            <h1 className={styles.title}>Your latest support summary</h1>
            <p className={styles.body}>
              Review what you shared, revisit the main patterns from your
              check-in, and choose the next step that feels most supportive.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.secondaryAction} href="/patient">
              Back to portal
            </Link>
            {report?.session.can_resume ? (
              <Link
                className={styles.primaryAction}
                href={`/eiva-session?session_id=${report.session.id}`}
              >
                Resume assessment
              </Link>
            ) : (
              <Link
                className={styles.primaryAction}
                href={
                  report?.linked_chat_session_id
                    ? `/chat?chat_session_id=${report.linked_chat_session_id}`
                    : `/chat?assessment_session_id=${assessmentSessionId}`
                }
              >
                Continue with Eiva
              </Link>
            )}
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Preparing your report</h2>
            <p className={styles.sectionBody}>
              Pulling together your answers and most recent guidance.
            </p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Report issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && report ? (
          <>
            <section className={styles.summaryCard}>
              <div className={styles.summaryMeta}>
                <span className={styles.metaPill}>
                  Status:{" "}
                  {report.session.can_resume ? "In progress" : "Completed"}
                </span>
                <span className={styles.metaPill}>
                  Last activity:{" "}
                  {formatDateTime(report.session.last_activity_at)}
                </span>
                {report.latest_chat_severity ? (
                  <span className={styles.metaPill}>
                    Latest Eiva signal: {report.latest_chat_severity}
                  </span>
                ) : null}
              </div>

              <div className={styles.summaryBody}>
                <p className={styles.kicker}>Summary</p>
                <h2 className={styles.sectionTitle}>
                  What this check-in reflects
                </h2>
                <p className={styles.longBody}>{report.summary}</p>
              </div>

              <div className={styles.calloutRow}>
                <div
                  className={`${styles.calloutCard} ${
                    report.latest_chat_escalation ? styles.calloutElevated : ""
                  }`.trim()}
                >
                  <p className={styles.calloutLabel}>Suggested next step</p>
                  <p className={styles.calloutText}>
                    {report.latest_chat_escalation
                      ? "Eiva is seeing signs that may deserve professional follow-up soon."
                      : report.session.can_resume
                        ? "Resume the unfinished assessment to sharpen the guidance and complete your summary."
                        : "Continue into Eiva for supportive reflection, self-help ideas, and a gentler next step."}
                  </p>

                  <div className={styles.calloutActions}>
                    {report.latest_chat_escalation ? (
                      <Link
                        className={styles.primaryAction}
                        href={doctorBookingHref}
                      >
                        Book a doctor
                      </Link>
                    ) : null}

                    {!report.session.can_resume ? (
                      <Link
                        className={styles.secondaryAction}
                        href={
                          report.linked_chat_session_id
                            ? `/chat?chat_session_id=${report.linked_chat_session_id}`
                            : `/chat?assessment_session_id=${assessmentSessionId}`
                        }
                      >
                        Continue with Eiva
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>

            <section className={styles.responsesCard}>
              <div className={styles.responsesHeader}>
                <div>
                  <p className={styles.kicker}>Responses</p>
                  <h2 className={styles.sectionTitle}>What you shared</h2>
                </div>
              </div>

              <div className={styles.responsesList}>
                {report.responses.map((response) => (
                  <article
                    key={response.question_key}
                    className={styles.responseItem}
                  >
                    <p className={styles.responseQuestion}>
                      {response.question}
                    </p>
                    <p className={styles.responseAnswer}>{response.answer}</p>
                    <p className={styles.responseMeta}>
                      Answered {formatDateTime(response.answered_at)}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
