"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";
import styles from "@/src/public/components/AuthPage.module.css";
import {
  buildOnboardingHref,
  normalizeAuthTypeHint,
  resolveAuthenticatedDestination,
  type AuthUserType,
} from "@/src/shared/lib/authRouting";

type AuthMode = "signin" | "signup";

type AuthPageProps = {
  nextPath?: string;
  typeHint?: string;
};

const publicNavLinks = [
  { label: "Back to home", href: "/" },
  { label: "What SheHealy does", href: "/#what-shehealy-does" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Why women trust SheHealy", href: "/#trust" },
] as const;

function normalizeNextPath(nextPath?: string): string | undefined {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return undefined;
  }

  return nextPath;
}

export default function AuthPage({ nextPath, typeHint }: AuthPageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(
    () => normalizeNextPath(nextPath),
    [nextPath],
  );

  const [mode, setMode] = useState<AuthMode>("signup");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userType, setUserType] = useState<AuthUserType>(
    normalizeAuthTypeHint(typeHint),
  );
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [patientConsentAccepted, setPatientConsentAccepted] = useState(false);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      setLoading(true);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          if (active) {
            setLoading(false);
          }
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: session.access_token,
          userRole: session.user.user_metadata?.role,
          nextPath: resolvedNextPath,
          typeHint: userType,
        });

        router.replace(destination);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while checking your session.",
        );
        setLoading(false);
      }
    }

    void hydrateSession();

    return () => {
      active = false;
    };
  }, [resolvedNextPath, router, userType]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setInfo(null);

    try {
      if (!email.trim() || !password.trim()) {
        throw new Error("Email and password are required.");
      }

      if (mode === "signup" && !fullName.trim()) {
        throw new Error(
          "Please add your full name before creating an account.",
        );
      }

      if (
        mode === "signup" &&
        userType === "patient" &&
        !patientConsentAccepted
      ) {
        throw new Error(
          "Please accept the patient consent checkbox to create your account.",
        );
      }

      if (mode === "signin") {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

        if (signInError) {
          throw signInError;
        }

        if (!data.session?.access_token) {
          throw new Error("Unable to start your session. Please try again.");
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: data.session.access_token,
          userRole: data.user?.user_metadata?.role,
          nextPath: resolvedNextPath,
          typeHint: userType,
        });

        router.replace(destination);
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            ...(userType === "patient"
              ? {
                  consent_to_ai: true,
                  consent_to_data_processing: true,
                  registration_consent_accepted_at: new Date().toISOString(),
                }
              : {}),
            ...(userType === "doctor" ? { role: "doctor" } : {}),
          },
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      if (!data.session?.access_token) {
        setInfo(
          userType === "doctor"
            ? "Your doctor account was created. Please confirm your email, then sign in to continue to doctor onboarding."
            : "Your account was created. Please confirm your email, then sign in to continue to patient onboarding.",
        );
        return;
      }

      router.replace(buildOnboardingHref(userType, resolvedNextPath));
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while signing you in.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.utilityBar}>
        <div className={styles.utilityBarTop}>
          <Link href="/" className={styles.brandLink}>
            SheHealy
          </Link>
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={
              mobileMenuOpen
                ? "Close public navigation menu"
                : "Open public navigation menu"
            }
            className={styles.menuButton}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span className={styles.menuIcon}>
              <span
                className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineTopOpen : ""}`.trim()}
              />
              <span
                className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineMiddleOpen : ""}`.trim()}
              />
              <span
                className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineBottomOpen : ""}`.trim()}
              />
            </span>
          </button>
        </div>
        <nav
          className={`${styles.utilityNav} ${mobileMenuOpen ? styles.utilityNavOpen : ""}`.trim()}
          aria-label="Public navigation"
        >
          {publicNavLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={styles.utilityLink}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className={styles.layout}>
        <section className={styles.panel}>
          <div>
            <p className={styles.eyebrow}>Unified Access</p>
            <h1 className={styles.title}>
              One sign-in for patients and doctors
            </h1>
            <p className={styles.body}>
              Choose how you use SheHealy, then continue with a single account
              entrypoint that routes you to the right experience automatically.
            </p>
          </div>

          <div className={styles.featureList}>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Shared authentication</h2>
              <p className={styles.featureBody}>
                Patients and doctors both enter through the same secure access
                flow.
              </p>
            </div>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Role-aware routing</h2>
              <p className={styles.featureBody}>
                Admins, doctors, and patients are redirected to the right portal
                after sign-in.
              </p>
            </div>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Separate onboarding</h2>
              <p className={styles.featureBody}>
                Patients and doctors still complete their own role-specific
                onboarding after auth.
              </p>
            </div>
          </div>
        </section>

        <section className={styles.formCard}>
          {loading ? (
            <div className={styles.formHeader}>
              <h2 className={styles.formTitle}>Preparing your access</h2>
              <p className={styles.formSubtext}>
                Checking whether you already have an active SheHealy session.
              </p>
            </div>
          ) : (
            <>
              <div className={styles.formHeader}>
                <h2 className={styles.formTitle}>
                  {mode === "signup"
                    ? "Create your account"
                    : "Sign in to continue"}
                </h2>
                <p className={styles.formSubtext}>
                  {mode === "signup"
                    ? "Choose your user type first so we can send you into the right onboarding flow."
                    : "Choose the access type you want to continue with, then sign in with your existing SheHealy account."}
                </p>
                <Link href="/" className={styles.formHelpLink}>
                  Need to understand SheHealy first? See how it works
                </Link>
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

              <div className={styles.modeRow}>
                <button
                  className={`${styles.modeButton} ${mode === "signup" ? styles.modeButtonActive : ""}`.trim()}
                  type="button"
                  onClick={() => setMode("signup")}
                >
                  Sign up
                </button>
                <button
                  className={`${styles.modeButton} ${mode === "signin" ? styles.modeButtonActive : ""}`.trim()}
                  type="button"
                  onClick={() => setMode("signin")}
                >
                  Sign in
                </button>
              </div>

              {mode === "signup" ? (
                <div className={styles.roleGrid}>
                  <button
                    className={`${styles.roleCard} ${
                      userType === "patient" ? styles.roleCardActive : ""
                    }`.trim()}
                    type="button"
                    onClick={() => setUserType("patient")}
                  >
                    <span className={styles.roleLabel}>Patient</span>
                    <span className={styles.roleCopy}>
                      Saheli, reports, doctor booking, and care follow-up
                    </span>
                  </button>
                  <button
                    className={`${styles.roleCard} ${
                      userType === "doctor" ? styles.roleCardActive : ""
                    }`.trim()}
                    type="button"
                    onClick={() => setUserType("doctor")}
                  >
                    <span className={styles.roleLabel}>Doctor</span>
                    <span className={styles.roleCopy}>
                      Profile onboarding, availability, patients, and
                      consultations
                    </span>
                  </button>
                </div>
              ) : (
                <div className={styles.signInChoiceRow}>
                  <button
                    className={`${styles.signInChoiceButton} ${
                      userType === "patient"
                        ? styles.signInChoiceButtonActive
                        : ""
                    }`.trim()}
                    type="button"
                    onClick={() => setUserType("patient")}
                  >
                    Sign in as patient
                  </button>
                  <button
                    className={`${styles.signInChoiceButton} ${
                      userType === "doctor"
                        ? styles.signInChoiceButtonActive
                        : ""
                    }`.trim()}
                    type="button"
                    onClick={() => setUserType("doctor")}
                  >
                    Sign in as doctor
                  </button>
                </div>
              )}

              <form className={styles.form} onSubmit={handleSubmit}>
                {mode === "signup" ? (
                  <label className={styles.field}>
                    <span className={styles.label}>Full name</span>
                    <input
                      className={styles.input}
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder={
                        userType === "doctor"
                          ? "Dr. Jane Doe"
                          : "How should SheHealy address you?"
                      }
                      disabled={pending}
                    />
                  </label>
                ) : null}

                <label className={styles.field}>
                  <span className={styles.label}>Email</span>
                  <input
                    className={styles.input}
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    disabled={pending}
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.label}>Password</span>
                  <input
                    className={styles.input}
                    type="password"
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 6 characters"
                    disabled={pending}
                  />
                </label>

                {mode === "signup" && userType === "patient" ? (
                  <label className={styles.checkboxRow}>
                    <input
                      className={styles.checkbox}
                      type="checkbox"
                      checked={patientConsentAccepted}
                      onChange={(event) =>
                        setPatientConsentAccepted(event.target.checked)
                      }
                      disabled={pending}
                    />
                    <span className={styles.checkboxText}>
                      I consent to SheHealy using my information for AI support,
                      summaries, secure data storage, and future care
                      continuity.
                    </span>
                  </label>
                ) : null}

                <div className={styles.actions}>
                  <button
                    className={styles.primaryButton}
                    type="submit"
                    disabled={pending}
                  >
                    {pending
                      ? mode === "signup"
                        ? "Creating account..."
                        : "Signing in..."
                      : mode === "signup"
                        ? `Create ${userType} account`
                        : `Sign in as ${userType}`}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
