"use client";

import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  MessageCircleHeart,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import styles from "@/src/features/healie/components/EivaPlanManagementCard.module.css";
import { buildAuthHref } from "@/src/shared/lib/authRouting";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type EivaPlan = {
  code: "standard";
  name: "Standard";
  amountSubunits: 9900;
  currency: "INR";
  interval: "month";
};

type EivaSubscriptionSummary = {
  plan: EivaPlan;
  subscription: {
    status: string;
    currentPeriodEnd: string | null;
    cancelAtCycleEnd: boolean;
  } | null;
  entitlement: {
    canSendMessage: boolean;
    freeQuestionsUsed: number;
    freeQuestionsRemaining: number;
    subscriptionStatus: string | null;
    currentPeriodEnd: string | null;
    offer: EivaPlan;
  };
};

type EivaPlanManagementCardProps = {
  returnPath?: string;
};

const CANCELLABLE_STATUSES = new Set(["authenticated", "active", "pending"]);

function formatBillingDate(value: string | null): string | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatSubscriptionStatus(status: string): string {
  switch (status.toLowerCase()) {
    case "authenticated":
    case "active":
      return "Active";
    case "pending":
      return "Payment pending";
    case "halted":
      return "Payment issue";
    case "paused":
      return "Paused";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    default:
      return status.replaceAll("_", " ");
  }
}

function isSubscriptionUsable(summary: EivaSubscriptionSummary): boolean {
  return Boolean(
    summary.entitlement.subscriptionStatus &&
      summary.entitlement.canSendMessage,
  );
}

export default function EivaPlanManagementCard({
  returnPath = "/healie/profile",
}: EivaPlanManagementCardProps) {
  const router = useRouter();
  const [summary, setSummary] = useState<EivaSubscriptionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [confirmingCancellation, setConfirmingCancellation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleMissingSession = useCallback(() => {
    router.replace(buildAuthHref({ nextPath: returnPath, type: "healie" }));
  }, [returnPath, router]);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await clientAuthedFetchJson<EivaSubscriptionSummary>(
        "/api/eiva/subscription",
        {
          onMissingSession: handleMissingSession,
          defaultErrorMessage: "Unable to load your EIVA plan.",
        },
      );
      setSummary(data);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to load your EIVA plan.",
      );
    } finally {
      setLoading(false);
    }
  }, [handleMissingSession]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const currentPeriodEnd = useMemo(
    () =>
      formatBillingDate(
        summary?.subscription?.currentPeriodEnd ??
          summary?.entitlement.currentPeriodEnd ??
          null,
      ),
    [summary],
  );

  async function handleCancelSubscription() {
    if (!summary?.subscription || cancelling) {
      return;
    }

    setCancelling(true);
    setError(null);
    setMessage(null);

    try {
      const updated = await clientAuthedFetchJson<EivaSubscriptionSummary>(
        "/api/eiva/subscription",
        {
          method: "DELETE",
          onMissingSession: handleMissingSession,
          defaultErrorMessage: "Unable to cancel your EIVA subscription.",
        },
      );
      setSummary(updated);
      setConfirmingCancellation(false);
      const accessEnd = formatBillingDate(
        updated.subscription?.currentPeriodEnd ??
          updated.entitlement.currentPeriodEnd,
      );
      setMessage(
        accessEnd
          ? `Your subscription will not renew. Standard access remains available until ${accessEnd}.`
          : "Your subscription will not renew after the current billing period.",
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to cancel your EIVA subscription.",
      );
    } finally {
      setCancelling(false);
    }
  }

  const subscription = summary?.subscription ?? null;
  const hasUsableSubscription = summary
    ? isSubscriptionUsable(summary)
    : false;
  const canCancel = Boolean(
    subscription &&
      CANCELLABLE_STATUSES.has(subscription.status.toLowerCase()) &&
      !subscription.cancelAtCycleEnd,
  );

  return (
    <section className={styles.card} aria-labelledby="eiva-plan-title">
      <div className={styles.header}>
        <div>
          <p className={styles.kicker}>EIVA plan</p>
          <h2 id="eiva-plan-title" className={styles.title}>
            Manage your chat access
          </h2>
          <p className={styles.body}>
            Review your EIVA allowance, billing status, and subscription
            renewal.
          </p>
        </div>
        <span className={styles.planIcon} aria-hidden="true">
          <CreditCard />
        </span>
      </div>

      {loading ? (
        <div className={styles.loading} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          <span>Loading your EIVA plan...</span>
        </div>
      ) : error && !summary ? (
        <div className={styles.loadError} role="alert">
          <TriangleAlert aria-hidden="true" />
          <div>
            <p>{error}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => void loadSummary()}
            >
              <RefreshCw aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>
      ) : summary ? (
        <>
          <div className={styles.planPanel}>
            <div className={styles.planIdentity}>
              <div>
                <div className={styles.planNameRow}>
                  <h3 className={styles.planName}>
                    {hasUsableSubscription
                      ? `EIVA ${summary.plan.name}`
                      : "Free access"}
                  </h3>
                  <span
                    className={`${styles.statusBadge} ${
                      hasUsableSubscription
                        ? styles.statusActive
                        : styles.statusNeutral
                    }`}
                  >
                    {hasUsableSubscription ? (
                      <CheckCircle2 aria-hidden="true" />
                    ) : (
                      <MessageCircleHeart aria-hidden="true" />
                    )}
                    {hasUsableSubscription
                      ? formatSubscriptionStatus(
                          subscription?.status ??
                            summary.entitlement.subscriptionStatus ??
                            "active",
                        )
                      : "Free"}
                  </span>
                </div>
                <p className={styles.planDescription}>
                  {hasUsableSubscription
                    ? "Unlimited EIVA conversations while your Standard plan is active."
                    : `${summary.entitlement.freeQuestionsRemaining} of 15 free questions remaining.`}
                </p>
              </div>

              <div className={styles.priceBlock}>
                <strong>
                  {hasUsableSubscription
                    ? `₹${summary.plan.amountSubunits / 100}`
                    : "₹0"}
                </strong>
                <span>{hasUsableSubscription ? "/ month" : "free tier"}</span>
              </div>
            </div>

            <div className={styles.detailsGrid}>
              <div className={styles.detail}>
                <span>Questions used</span>
                <strong>{summary.entitlement.freeQuestionsUsed} of 15</strong>
              </div>
              <div className={styles.detail}>
                <span>
                  {subscription?.cancelAtCycleEnd
                    ? "Standard access until"
                    : hasUsableSubscription
                      ? "Next renewal"
                      : "Standard plan"}
                </span>
                <strong>
                  {subscription?.cancelAtCycleEnd && currentPeriodEnd
                    ? currentPeriodEnd
                    : hasUsableSubscription && currentPeriodEnd
                      ? currentPeriodEnd
                      : "₹99 / month"}
                </strong>
              </div>
            </div>

            {subscription?.cancelAtCycleEnd ? (
              <div className={styles.notice}>
                <CalendarClock aria-hidden="true" />
                <p>
                  Renewal is cancelled.
                  {currentPeriodEnd
                    ? ` You can continue using Standard until ${currentPeriodEnd}.`
                    : " You can continue using Standard through the current billing period."}
                </p>
              </div>
            ) : null}
          </div>

          <div className={styles.feedback} aria-live="polite">
            {message ? <p className={styles.successMessage}>{message}</p> : null}
            {error ? <p className={styles.errorMessage}>{error}</p> : null}
          </div>

          {confirmingCancellation ? (
            <div
              className={styles.confirmation}
              role="alertdialog"
              aria-labelledby="cancel-eiva-title"
              aria-describedby="cancel-eiva-description"
            >
              <div>
                <h3 id="cancel-eiva-title">Cancel Standard renewal?</h3>
                <p id="cancel-eiva-description">
                  You will not be charged again.
                  {currentPeriodEnd
                    ? ` Your Standard access will continue until ${currentPeriodEnd}.`
                    : " Your Standard access will continue until the end of this billing period."}
                </p>
              </div>
              <div className={styles.confirmationActions}>
                <button
                  type="button"
                  className={styles.keepButton}
                  onClick={() => setConfirmingCancellation(false)}
                  disabled={cancelling}
                  autoFocus
                >
                  Keep Standard
                </button>
                <button
                  type="button"
                  className={styles.cancelConfirmButton}
                  onClick={() => void handleCancelSubscription()}
                  disabled={cancelling}
                >
                  {cancelling ? "Cancelling..." : "Cancel renewal"}
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.actions}>
              <Link className={styles.primaryLink} href="/chat">
                {hasUsableSubscription ? "Open EIVA" : "Continue to EIVA"}
              </Link>
              {canCancel ? (
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => {
                    setMessage(null);
                    setError(null);
                    setConfirmingCancellation(true);
                  }}
                >
                  Cancel subscription
                </button>
              ) : null}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
