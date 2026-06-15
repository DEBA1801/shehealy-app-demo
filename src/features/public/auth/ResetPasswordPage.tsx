"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";
import styles from "@/src/features/public/auth/AuthPage.module.css";
import { MinimalFooter } from "@/src/features/public/homepage/MinimalFooter";
import { performGlobalSignOut } from "@/src/shared/lib/clientSignOut";
import { getClientSession } from "@/src/shared/lib/clientSession";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Supabase JS v2 automatically picks up the recovery token from the URL
    // fragment (#access_token=...) when onAuthStateChange fires PASSWORD_RECOVERY.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true);
      }
    });

    // Also check if the user already has a session (e.g. if they navigated here
    // from Supabase email and the token was already exchanged).
    getClientSession({ forceRefresh: true }).then((session) => {
      if (session) {
        setReady(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setInfo(null);

    try {
      if (!password.trim()) {
        throw new Error("Please enter your new password.");
      }

      if (password.length < 6) {
        throw new Error("Please enter a password that is at least 6 characters long.");
      }

      if (password !== confirmPassword) {
        throw new Error(
          "Passwords do not match. Please make sure both password fields are identical.",
        );
      }


      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        throw updateError;
      }

      setInfo(
        "Your password has been updated successfully. Redirecting you to sign in\u2026",
      );

      // Sign out to clear the recovery session, then redirect to login
      setTimeout(async () => {
        await performGlobalSignOut();
        router.replace("/auth");
      }, 2000);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating your password.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <main className={styles.shell}>
        <div className={styles.utilityBar}>
          <div className={styles.utilityBarTop}>
            <Link href="/" className={styles.brandLink}>
              SheHealy
            </Link>
          </div>
        </div>
        <div className={styles.layout}>
          <section className={styles.panel}>
          <div>
            <p className={styles.eyebrow}>Account Recovery</p>
            <h1 className={styles.title}>Set a new password</h1>
            <p className={styles.body}>
              Choose a strong, unique password for your SheHealy account. You
              will be signed out and redirected to sign in with your new
              password.
            </p>
          </div>

          <div className={styles.featureList}>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Secure reset</h2>
              <p className={styles.featureBody}>
                Your password is encrypted and never stored in plain text. Only
                you can set it.
              </p>
            </div>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Instant access</h2>
              <p className={styles.featureBody}>
                As soon as you save your new password, you can sign in and
                continue where you left off.
              </p>
            </div>
          </div>
        </section>

        <section className={styles.formCard}>
          {!ready ? (
            <div className={styles.formHeader}>
              <h2 className={styles.formTitle}>Verifying your reset link</h2>
              <p className={styles.formSubtext}>
                Please wait while we verify your password reset token. If this
                takes too long, the link may have expired —{" "}
                <Link href="/auth" className={styles.forgotLink}>
                  request a new one
                </Link>
                .
              </p>
            </div>
          ) : (
            <>
              <div className={styles.formHeader}>
                <h2 className={styles.formTitle}>Choose your new password</h2>
                <p className={styles.formSubtext}>
                  Enter and confirm your new password below.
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

              <form className={styles.form} onSubmit={handleSubmit}>
                <label className={styles.field}>
                  <span className={styles.label}>New password</span>
                  <input
                    className={styles.input}
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 6 characters"
                    disabled={pending || Boolean(info)}
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.label}>Confirm new password</span>
                  <input
                    className={styles.input}
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Re-enter your new password"
                    disabled={pending || Boolean(info)}
                  />
                </label>

                <div className={styles.actions}>
                  <button
                    className={styles.primaryButton}
                    type="submit"
                    disabled={pending || Boolean(info)}
                  >
                    {pending ? "Updating password..." : "Save new password"}
                  </button>
                </div>
              </form>

              <Link href="/auth" className={styles.forgotLink}>
                Back to sign in
              </Link>
            </>
          )}
          </section>
        </div>
      </main>
      <MinimalFooter />
    </>
  );
}
