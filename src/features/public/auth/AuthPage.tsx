"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";
import styles from "@/src/features/public/auth/AuthPage.module.css";
import {
  getSignupNoSessionMessage,
  isDuplicateSignupResult,
} from "@/src/features/public/auth/signupResult";
import { getClientSession } from "@/src/shared/lib/clientSession";
import {
  buildAdminAuthHref,
  buildOnboardingHref,
  normalizeAuthTypeHint,
  resolveAuthenticatedDestination,
  verifyAdminSession,
  type AuthUserType,
} from "@/src/shared/lib/authRouting";

type AuthMode = "signin" | "signup" | "forgot";

type AuthPageProps = {
  nextPath?: string;
  typeHint?: string;
};

type FieldIconName = "doctor" | "email" | "lock" | "patient" | "user";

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

function FieldIcon({ name }: { name: FieldIconName }) {
  if (name === "doctor") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M9 5v5a3 3 0 0 0 6 0V5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <path
          d="M12 13v2.5a3.5 3.5 0 1 0 7 0V14"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <circle
          cx="19"
          cy="14"
          r="1.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  if (name === "email") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <path
          d="m5 8 6.136 4.602a1.5 1.5 0 0 0 1.728 0L19 8"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  if (name === "lock") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M8 10V8a4 4 0 1 1 8 0v2"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <rect
          x="5"
          y="10"
          width="14"
          height="10"
          rx="2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M12 13.5v3"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  if (name === "patient") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 20.25s-6.75-4.2-6.75-9.18A3.82 3.82 0 0 1 9.07 7.25c1.18 0 2.3.55 2.93 1.48.63-.93 1.75-1.48 2.93-1.48a3.82 3.82 0 0 1 3.82 3.82c0 4.98-6.75 9.18-6.75 9.18Z"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M5 19a7 7 0 0 1 14 0"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 5C7 5 2.73 8.11 1 12.46c1.73 4.35 6 7.54 11 7.54s9.27-3.19 11-7.54C21.27 8.11 17 5 12 5Z"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <circle
          cx="12"
          cy="12"
          r="2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M3 3l18 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
        fill="none"
      />
      <path
        d="M10.584 10.587A2.5 2.5 0 0 0 12 15c1.38 0 2.5-1.12 2.5-2.5 0-.554-.184-1.063-.5-1.482"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M9.513 5.73c.881-.36 1.86-.57 2.987-.57 5 0 9.27 3.11 11 7.46-.595 1.494-1.635 2.793-2.974 3.75M5.106 7.697C4.054 8.84 3.264 10.24 2.905 11.82c1.73 4.35 6 7.54 11 7.54.844 0 1.663-.053 2.458-.153"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function LoadingSpinner() {
  return <span className={styles.loadingSpinner} aria-hidden="true" />;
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
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [patientConsentAccepted, setPatientConsentAccepted] = useState(false);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      setLoading(true);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          if (active) {
            setLoading(false);
          }
          return;
        }

        const hasAdminAccess = await verifyAdminSession(session.access_token);

        if (hasAdminAccess) {
          router.replace(buildAdminAuthHref());
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: session.access_token,
          userRole: session.user.user_metadata?.role,
          userEmail: session.user.email,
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
      if (mode === "forgot") {
        if (!email.trim()) {
          throw new Error("Please enter your email address.");
        }

        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth/reset-password`,
          },
        );

        if (resetError) {
          throw resetError;
        }

        setInfo(
          "If an account exists for that email, you will receive a password reset link shortly. Please check your inbox and spam folder.",
        );
        return;
      }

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

        const hasAdminAccess = await verifyAdminSession(
          data.session.access_token,
        );

        if (hasAdminAccess) {
          await supabase.auth.signOut();
          router.replace(buildAdminAuthHref());
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: data.session.access_token,
          userRole: data.user?.user_metadata?.role,
          userEmail: data.user?.email,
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
                  role: "patient",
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
        const duplicateSignup = isDuplicateSignupResult(data);
        const noSessionMessage = getSignupNoSessionMessage({
          userType,
          duplicateSignup,
        });

        if (duplicateSignup) {
          throw new Error(noSessionMessage);
        }

        setInfo(
          noSessionMessage,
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
        <section className={styles.formCard}>
          {loading ? (
            <div className={styles.formHeader}>
              <p className={styles.eyebrow}>Unified Access</p>
              <h1 className={styles.pageTitle}>Access your SheHealy account</h1>
              <h2 className={styles.formTitle}>Preparing your access</h2>
              <p className={styles.formSubtext}>
                Checking whether you already have an active SheHealy session.
              </p>
            </div>
          ) : (
            <>
              <div className={styles.formHeader}>
                <p className={styles.eyebrow}>Unified Access</p>
                <h1 className={styles.pageTitle}>
                  {mode === "forgot"
                    ? "Reset access to your SheHealy account"
                    : "Access your SheHealy account"}
                </h1>
                <h2 className={styles.formTitle}>
                  {mode === "forgot"
                    ? "Reset your password"
                    : mode === "signup"
                      ? "Create your account"
                      : "Sign in to continue"}
                </h2>
                <p className={styles.formSubtext}>
                  {mode === "forgot"
                    ? "Enter the email address linked to your SheHealy account and we\u2019ll send you a secure link to set a new password."
                    : mode === "signup"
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

              {mode !== "forgot" ? (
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
              ) : null}

              {mode === "forgot" ? (
                <form className={styles.form} onSubmit={handleSubmit}>
                  <label className={styles.field}>
                    <span className={styles.label}>Email</span>
                    <div className={styles.inputShell}>
                      <span className={styles.inputIcon}>
                        <FieldIcon name="email" />
                      </span>
                      <input
                        className={`${styles.input} ${styles.inputWithIcon}`}
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@example.com"
                        disabled={pending}
                      />
                    </div>
                  </label>

                  <div className={styles.actions}>
                    <button
                      className={styles.primaryButton}
                      type="submit"
                      disabled={pending}
                    >
                      <span className={styles.buttonContent}>
                        {pending ? <LoadingSpinner /> : null}
                        <span>
                          {pending
                            ? "Sending reset link..."
                            : "Send password reset link"}
                        </span>
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className={styles.forgotLink}
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                      setInfo(null);
                    }}
                  >
                    Back to sign in
                  </button>
                </form>
              ) : (
                <>
                  {mode === "signup" ? (
                    <div className={styles.roleGrid}>
                      <button
                        className={`${styles.roleCard} ${
                          userType === "patient" ? styles.roleCardActive : ""
                        }`.trim()}
                        type="button"
                        onClick={() => setUserType("patient")}
                      >
                        <span className={styles.roleIcon}>
                          <FieldIcon name="patient" />
                        </span>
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
                        <span className={styles.roleIcon}>
                          <FieldIcon name="doctor" />
                        </span>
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
                        <span className={styles.signInChoiceIcon}>
                          <FieldIcon name="patient" />
                        </span>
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
                        <span className={styles.signInChoiceIcon}>
                          <FieldIcon name="doctor" />
                        </span>
                        Sign in as doctor
                      </button>
                    </div>
                  )}

                  <form className={styles.form} onSubmit={handleSubmit}>
                    {mode === "signup" ? (
                      <label className={styles.field}>
                        <span className={styles.label}>Full name</span>
                        <div className={styles.inputShell}>
                          <span className={styles.inputIcon}>
                            <FieldIcon name="user" />
                          </span>
                          <input
                            className={`${styles.input} ${styles.inputWithIcon}`}
                            type="text"
                            autoComplete="name"
                            value={fullName}
                            onChange={(event) =>
                              setFullName(event.target.value)
                            }
                            placeholder={
                              userType === "doctor"
                                ? "Dr. Jane Doe"
                                : "How should SheHealy address you?"
                            }
                            disabled={pending}
                          />
                        </div>
                      </label>
                    ) : null}

                    <label className={styles.field}>
                      <span className={styles.label}>Email</span>
                      <div className={styles.inputShell}>
                        <span className={styles.inputIcon}>
                          <FieldIcon name="email" />
                        </span>
                        <input
                          className={`${styles.input} ${styles.inputWithIcon}`}
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          placeholder="you@example.com"
                          disabled={pending}
                        />
                      </div>
                    </label>

                    <label className={styles.field}>
                      <span className={styles.label}>Password</span>
                      <div className={styles.inputShell}>
                        <span className={styles.inputIcon}>
                          <FieldIcon name="lock" />
                        </span>
                        <input
                          className={`${styles.input} ${styles.inputWithIcon}`}
                          type={showPassword ? "text" : "password"}
                          autoComplete={
                            mode === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          placeholder="At least 6 characters"
                          disabled={pending}
                        />
                        <button
                          type="button"
                          className={styles.passwordToggle}
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          disabled={pending}
                        >
                          <EyeIcon open={showPassword} />
                        </button>
                      </div>
                    </label>

                    {mode === "signin" ? (
                      <button
                        type="button"
                        className={styles.forgotLink}
                        onClick={() => {
                          setMode("forgot");
                          setError(null);
                          setInfo(null);
                        }}
                      >
                        Forgot your password?
                      </button>
                    ) : null}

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
                          I consent to SheHealy using my information for AI
                          support, summaries, secure data storage, and future
                          care continuity.
                        </span>
                      </label>
                    ) : null}

                    <div className={styles.actions}>
                      <button
                        className={styles.primaryButton}
                        type="submit"
                        disabled={pending}
                      >
                        <span className={styles.buttonContent}>
                          {pending ? <LoadingSpinner /> : null}
                          <span>
                            {pending
                              ? mode === "signup"
                                ? "Creating account..."
                                : "Signing in..."
                              : mode === "signup"
                                ? `Create ${userType} account`
                                : `Sign in as ${userType}`}
                          </span>
                        </span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
