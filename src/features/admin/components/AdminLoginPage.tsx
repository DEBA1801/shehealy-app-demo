"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";
import { performGlobalSignOut } from "@/src/shared/lib/clientSignOut";
import {
  resolveAdminDestination,
  verifyAdminSession,
} from "@/src/shared/lib/authRouting";
import styles from "@/src/features/admin/components/AdminSurface.module.css";
import { getClientSession } from "@/src/shared/lib/clientSession";

type AdminLoginPageProps = {
  nextPath?: string;
};

type FieldIconName = "email" | "lock";

function FieldIcon({ name }: { name: FieldIconName }) {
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

function normalizeAdminNextPath(nextPath?: string): string {
  return resolveAdminDestination(nextPath);
}

export default function AdminLoginPage({ nextPath }: AdminLoginPageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(
    () => normalizeAdminNextPath(nextPath),
    [nextPath],
  );
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Client-side validation state
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);

  const isEmailValid = useMemo(() => {
    if (!email) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  }, [email]);

  const isPasswordValid = useMemo(() => {
    return password.length >= 6;
  }, [password]);

  const showEmailError = emailTouched && !isEmailValid;
  const showPasswordError = passwordTouched && !isPasswordValid;

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      setLoading(true);
      setError(null);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          if (active) {
            setLoading(false);
          }
          return;
        }

        const hasAdminAccess = await verifyAdminSession(session.access_token);

        if (!active) {
          return;
        }

        if (hasAdminAccess) {
          router.replace(resolvedNextPath);
          return;
        }

        setLoading(false);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while checking admin access.",
        );
        setLoading(false);
      }
    }

    void hydrateSession();

    return () => {
      active = false;
    };
  }, [resolvedNextPath, router]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      document.documentElement.style.setProperty("--mouse-x", `${x}%`);
      document.documentElement.style.setProperty("--mouse-y", `${y}%`);
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailTouched(true);
    setPasswordTouched(true);

    if (!isEmailValid || !isPasswordValid) {
      setError("Please fix the validation errors before signing in.");
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/auth/signin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const result = (await response.json()) as {
        success?: boolean;
        access_token?: string;
        refresh_token?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error || 'Unable to sign in.');
      }

      if (!result.access_token || !result.refresh_token) {
        throw new Error(
          "Unable to start your admin session. Please try again.",
        );
      }

      const { data, error: setSessionError } = await supabase.auth.setSession({
        access_token: result.access_token,
        refresh_token: result.refresh_token,
      });

      if (setSessionError || !data.session?.access_token) {
        throw setSessionError ?? new Error(
          "Unable to start your admin session. Please try again.",
        );
      }

      const hasAdminAccess = await verifyAdminSession(
        data.session.access_token,
      );

      if (!hasAdminAccess) {
        await performGlobalSignOut();
        throw new Error("This account does not have admin access.");
      }

      router.replace(resolvedNextPath);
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
    <main className={styles.loginShell}>
      <section className={styles.loginCard}>
        <div className={styles.brandContainer}>
          <p className={styles.eyebrow}>SheHealy Admin</p>
        </div>
        <h1 className={styles.loginTitle}>Sign in</h1>
        <p className={styles.loginBody}>
          Use your admin credentials
        </p>

        {error ? (
          <div className={styles.statusCard} role="alert" aria-live="polite">
            {error}
          </div>
        ) : null}

        {loading ? (
          <p className={styles.loadingCopy}>Checking admin session...</p>
        ) : (
          <form onSubmit={handleSubmit} className={styles.loginForm} noValidate>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Email</span>
              <div className={styles.inputShell}>
                <span className={styles.inputIcon}>
                  <FieldIcon name="email" />
                </span>
                <input
                  className={`${styles.fieldInput} ${styles.fieldInputWithIcon}`}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  onBlur={() => setEmailTouched(true)}
                  disabled={pending}
                  required
                  aria-required="true"
                  aria-invalid={showEmailError ? "true" : undefined}
                  aria-describedby={showEmailError ? "email-error" : undefined}
                  placeholder="admin@shehealy.com"
                />
              </div>
              {showEmailError ? (
                <span id="email-error" className={styles.errorText} role="alert">
                  Please enter a valid email address.
                </span>
              ) : null}
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Password</span>
              <div className={styles.inputShell}>
                <span className={styles.inputIcon}>
                  <FieldIcon name="lock" />
                </span>
                <input
                  className={`${styles.fieldInput} ${styles.fieldInputWithIcon}`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  onBlur={() => setPasswordTouched(true)}
                  disabled={pending}
                  required
                  aria-required="true"
                  aria-invalid={showPasswordError ? "true" : undefined}
                  aria-describedby={showPasswordError ? "password-error" : undefined}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className={styles.passwordToggle}
                  onClick={() => setShowPassword((currentValue) => !currentValue)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  disabled={pending}
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
              {showPasswordError ? (
                <span id="password-error" className={styles.errorText} role="alert">
                  Password must be at least 6 characters.
                </span>
              ) : null}
            </label>

            <button
              className={styles.primaryButton}
              type="submit"
              disabled={pending}
            >
              {pending ? (
                <>
                  <span className={styles.spinner} aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                "Enter admin portal"
              )}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
