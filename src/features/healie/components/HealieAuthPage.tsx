"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import {
  buildAuthHref,
  buildOnboardingHref,
  rememberProfileCompletion,
  resolveAuthenticatedDestination,
} from "@/src/shared/lib/authRouting";
import {
  clientAuthedFetchJson,
  getClientAccessToken,
  getClientSession,
} from "@/src/shared/lib/clientSession";
import { performGlobalSignOut } from "@/src/shared/lib/clientSignOut";
import styles from "@/src/features/healie/components/HealieAuthPage.module.css";

type HealieMeResponse =
  | {
      authenticated: true;
      user: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      profile_complete: boolean;
      consultation_profile_complete: boolean;
      profile: {
        consent_to_ai: boolean;
        consent_to_data_processing: boolean;
      } | null;
      consultation_profile: {
        date_of_birth: string | null;
        gender: string | null;
        gender_self_describe: string | null;
        phone_number: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

type HealieOnboardingResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

type HealieAuthPageProps = {
  nextPath?: string;
};

function normalizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "/healie";
  }

  if (
    nextPath === "/healie" ||
    nextPath.startsWith("/healie/") ||
    nextPath === "/chat" ||
    nextPath.startsWith("/chat?") ||
    nextPath === "/eiva-session" ||
    nextPath.startsWith("/eiva-session?")
  ) {
    return nextPath;
  }

  return "/healie";
}

export default function HealieAuthPage({ nextPath }: HealieAuthPageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(
    () => normalizeNextPath(nextPath),
    [nextPath],
  );

  const [loading, setLoading] = useState(true);
  const [onboardingPending, setOnboardingPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [consentToAi, setConsentToAi] = useState(false);
  const [consentToDataProcessing, setConsentToDataProcessing] = useState(false);

  useEffect(() => {
    let active = true;

    async function hydrateHealieState() {
      setLoading(true);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          router.replace(
            buildAuthHref({ nextPath: resolvedNextPath, type: "healie" }),
          );
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: session.access_token,
          userRole: session.user.user_metadata?.role,
          userEmail: session.user.email,
          nextPath: resolvedNextPath,
          typeHint: "healie",
        });

        if (destination !== buildOnboardingHref("healie", resolvedNextPath)) {
          router.replace(destination);
          return;
        }

        const data = (await clientAuthedFetchJson("/api/healie/me", {
          defaultErrorMessage: "Unable to load your Healie onboarding state.",
        })) as HealieMeResponse;

        if (!active) {
          return;
        }

        if (!data.authenticated) {
          throw new Error("Unable to load your Healie onboarding state.");
        }

        setFullName(data.user.full_name ?? "");
        setConsentToAi(
          data.profile?.consent_to_ai ??
            session.user.user_metadata?.consent_to_ai === true,
        );
        setConsentToDataProcessing(
          data.profile?.consent_to_data_processing ??
            session.user.user_metadata?.consent_to_data_processing === true,
        );
        setInfo(
          "Finish your Healie onboarding so Eiva can personalize the support flow.",
        );
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading your account.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void hydrateHealieState();

    return () => {
      active = false;
    };
  }, [resolvedNextPath, router]);

  async function handleOnboardingSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setOnboardingPending(true);
    setError(null);
    setInfo(null);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        throw new Error("Please sign in again to finish onboarding.");
      }

      const data = (await clientAuthedFetchJson("/api/healie/onboarding", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        defaultErrorMessage: "Failed to save your onboarding details.",
        body: JSON.stringify({
          full_name: fullName.trim(),
          consent_to_ai: consentToAi,
          consent_to_data_processing: consentToDataProcessing,
        }),
      })) as HealieOnboardingResponse;

      if ("error" in data) {
        throw new Error(
          "error" in data
            ? data.error
            : "Failed to save your onboarding details.",
        );
      }

      rememberProfileCompletion({
        accessToken,
        type: "healie",
        complete: true,
      });
      router.replace(resolvedNextPath);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while saving onboarding.",
      );
    } finally {
      setOnboardingPending(false);
    }
  }

  async function handleSignOut() {
    await performGlobalSignOut();
    router.replace(
      buildAuthHref({ nextPath: resolvedNextPath, type: "healie" }),
    );
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.panel}>
          <div>
            <p className={styles.eyebrow}>Healie Onboarding</p>
            <h1 className={styles.title}>
              Finish setting up your Healie profile
            </h1>
            <p className={styles.body}>
              This one-time onboarding step connects Eiva sessions, reports, and
              future care support to the right Healie account.
            </p>
          </div>

          <div className={styles.featureList}>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Healie identity</h2>
              <p className={styles.featureBody}>
                Your assessment sessions and AI conversations stay attached to
                you.
              </p>
            </div>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Consent-driven setup</h2>
              <p className={styles.featureBody}>
                We collect only the consent needed to support guided care
                continuity.
              </p>
            </div>
          </div>
        </section>

        <section className={styles.formCard}>
          <div className={styles.formHeader}>
            <h2 className={styles.formTitle}>
              {loading ? "Preparing onboarding" : "Complete Healie onboarding"}
            </h2>
            <p className={styles.formSubtext}>
              {loading
                ? "Checking your session and existing Healie profile."
                : "A short final step so we can connect your Eiva activity to your Healie profile."}
            </p>
          </div>

          {error ? (
            <div className={`${styles.statusCard} ${styles.errorCard}`}>
              {error}
            </div>
          ) : null}
          {info ? (
            <div className={`${styles.statusCard} ${styles.infoCard}`}>
              {info}
            </div>
          ) : null}

          {!loading ? (
            <form className={styles.form} onSubmit={handleOnboardingSubmit}>
              <label className={styles.field}>
                <span className={styles.label}>Full name</span>
                <input
                  className={styles.input}
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Your name"
                  disabled={onboardingPending}
                />
              </label>

              <div className={styles.checkboxCard}>
                <label className={styles.checkboxRow}>
                  <input
                    className={styles.checkbox}
                    type="checkbox"
                    checked={consentToAi}
                    onChange={(event) => setConsentToAi(event.target.checked)}
                    disabled={onboardingPending}
                  />
                  <p className={styles.checkboxText}>
                    I consent to Eiva using my assessment and chat context to
                    provide personalized AI guidance.
                  </p>
                </label>

                <label className={styles.checkboxRow}>
                  <input
                    className={styles.checkbox}
                    type="checkbox"
                    checked={consentToDataProcessing}
                    onChange={(event) =>
                      setConsentToDataProcessing(event.target.checked)
                    }
                    disabled={onboardingPending}
                  />
                  <p className={styles.checkboxText}>
                    I consent to Eiva securely storing and processing my
                    Healie data for sessions, summaries, and future care
                    continuity.
                  </p>
                </label>
              </div>

              <div className={styles.actions}>
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={onboardingPending}
                >
                  {onboardingPending
                    ? "Saving onboarding..."
                    : "Complete onboarding"}
                </button>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={onboardingPending}
                >
                  Use another account
                </button>
              </div>
            </form>
          ) : null}
        </section>
      </div>
    </main>
  );
}
