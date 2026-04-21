"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";
import {
  resolveAdminDestination,
  verifyAdminSession,
} from "@/src/shared/lib/authRouting";
import styles from "@/src/features/admin/components/AdminSurface.module.css";
import { getClientSession } from "@/src/shared/lib/clientSession";

type AdminLoginPageProps = {
  nextPath?: string;
};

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
    setPending(true);
    setError(null);

    try {
      if (!email.trim() || !password.trim()) {
        throw new Error("Email and password are required.");
      }

      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError) {
        throw signInError;
      }

      if (!data.session?.access_token) {
        throw new Error(
          "Unable to start your admin session. Please try again.",
        );
      }

      const hasAdminAccess = await verifyAdminSession(
        data.session.access_token,
      );

      if (!hasAdminAccess) {
        await supabase.auth.signOut();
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
        <p className={styles.eyebrow}>SheHealy Admin</p>
        <h1 className={styles.loginTitle}>Sign in</h1>
        <p className={styles.loginBody}>
          Use your admin credentials to enter the internal portal.
        </p>

        {error ? <div className={styles.statusCard}>{error}</div> : null}

        {loading ? (
          <p className={styles.loadingCopy}>Checking admin session...</p>
        ) : (
          <form onSubmit={handleSubmit} className={styles.loginForm}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Email</span>
              <input
                className={styles.fieldInput}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={pending}
                placeholder="admin@shehealy.com"
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Password</span>
              <input
                className={styles.fieldInput}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={pending}
                placeholder="Enter your password"
              />
            </label>

            <button
              className={styles.primaryButton}
              type="submit"
              disabled={pending}
            >
              {pending ? "Signing in..." : "Enter admin portal"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
