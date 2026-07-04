"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";
import styles from "@/src/features/public/auth/AuthPage.module.css";
import { PublicSiteHeader, publicHomepageNavLinks } from "@/src/features/public/homepage/PublicSiteHeader";
import { MinimalFooter } from "@/src/features/public/homepage/MinimalFooter";
import { resolveAuthenticatedDestination } from "@/src/shared/lib/authRouting";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);

  useEffect(() => {
    async function checkSession() {
      try {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const searchParams = new URLSearchParams(window.location.search);

        const errorDescription = hashParams.get("error_description") || searchParams.get("error_description");
        const errorMsg = hashParams.get("error") || searchParams.get("error");

        if (errorDescription || errorMsg) {
          setError(
            errorDescription
              ? decodeURIComponent(errorDescription.replace(/\+/g, " "))
              : `Access Denied: ${errorMsg || "Invalid reset link"}`
          );
          setLoading(false);
          setSessionChecked(true);
          return;
        }

        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setError("Invalid or expired password reset link. Please request a new one.");
        }
      } catch (err) {
        setError("Failed to check your session.");
      } finally {
        setLoading(false);
        setSessionChecked(true);
      }
    }
    void checkSession();
  }, []);

  const isPasswordInvalid = touched && password.length < 6;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    setError(null);
    setInfo(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setPending(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: password,
      });

      if (updateError) {
        throw new Error(updateError.message || "Failed to update your password.");
      }

      setInfo("Password updated successfully! Logging you in...");

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Unable to retrieve session after password update.");
      }

      const destination = await resolveAuthenticatedDestination({
        accessToken: session.access_token,
        userRole: session.user.user_metadata?.role,
        userEmail: session.user.email,
        trustTypeHint: false,
      });

      setTimeout(() => {
        router.replace(destination);
      }, 1000);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while resetting your password."
      );
      setPending(false);
    }
  }

  const lockIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: "20px", height: "20px" }}>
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

  const eyeIcon = showPassword ? (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: "20px", height: "20px" }}>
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
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: "20px", height: "20px" }}>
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

  return (
    <>
      <main className={styles.shell}>
        <div className={styles.layout}>
          <PublicSiteHeader
            navLinks={publicHomepageNavLinks.map((link) => ({ ...link }))}
            currentPath="/auth"
          />

          <section className={styles.formCard}>
            <div className={styles.formHeader}>
              <p className={styles.stepTag}>Password Security</p>
              <h1 className={styles.pageTitle}>Reset Password</h1>
              <p className={styles.formSubtext}>
                Please choose a new password for your account below.
              </p>
            </div>

            {error ? (
              <div className={`${styles.statusCard} ${styles.errorCard}`}>
                {error}
              </div>
            ) : null}

            {error ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginTop: "1.5rem" }}>
                <a
                  href="/auth"
                  className={styles.primaryButton}
                  style={{
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                  }}
                >
                  Go to Sign-in
                </a>
              </div>
            ) : null}

            {info ? (
              <div className={`${styles.statusCard} ${styles.infoCard}`}>
                {info}
              </div>
            ) : null}

            {loading ? (
              <div className={styles.formHeader}>
                <p className={styles.formSubtext}>Verifying password reset link...</p>
              </div>
            ) : (
              sessionChecked && !error && (
                <form className={styles.form} onSubmit={handleSubmit}>
                  <label className={styles.field}>
                    <span className={styles.label}>New Password</span>
                    <div className={styles.inputShell} style={{ position: "relative" }}>
                      <span className={styles.inputIcon}>
                        {lockIcon}
                      </span>
                      <input
                        className={`${styles.input} ${styles.inputWithIcon}`}
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        onBlur={() => setTouched(true)}
                        placeholder="Choose a strong password"
                        disabled={pending}
                        required
                        aria-invalid={isPasswordInvalid ? "true" : "false"}
                        aria-describedby={isPasswordInvalid ? "password-error" : undefined}
                      />
                      <button
                        type="button"
                        className={styles.passwordToggle}
                        onClick={() => setShowPassword((curr) => !curr)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        disabled={pending}
                        style={{
                          position: "absolute",
                          right: "12px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "transparent",
                          border: "none",
                          color: "var(--color-text-secondary, #64748b)",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: 0,
                        }}
                      >
                        {eyeIcon}
                      </button>
                    </div>
                    {isPasswordInvalid && (
                      <div className={styles.errorMsg} id="password-error" role="alert">
                        <span aria-hidden="true">!</span> Password must be at least 6 characters.
                      </div>
                    )}
                  </label>

                  <div className={styles.actions}>
                    <button
                      className={styles.primaryButton}
                      type="submit"
                      disabled={pending}
                    >
                      <span className={styles.buttonContent}>
                        {pending ? <span className={styles.loadingSpinner} aria-hidden="true" /> : null}
                        <span>{pending ? "Updating..." : "Update Password"}</span>
                      </span>
                    </button>
                  </div>
                </form>
              )
            )}
          </section>
        </div>
      </main>
      <MinimalFooter />
    </>
  );
}
