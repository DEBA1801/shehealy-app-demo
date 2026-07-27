'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import styles from '@/src/features/admin/components/AdminInvitationAcceptPage.module.css';
import type { PublicAdminInvitation } from '@/src/features/admin/lib/adminInvitations';

type Props = { token: string };

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 5.5 5.7v5.8c0 4.3 2.6 7.8 6.5 9.5 3.9-1.7 6.5-5.2 6.5-9.5V5.7L12 3Z" />
      <path d="m9.2 12 1.8 1.8 3.9-4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6.5 12.4 3.4 3.4 7.6-8" />
    </svg>
  );
}

function formatExpiry(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'within 48 hours';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
    timeZoneName: 'short',
  }).format(date);
}

function getUnavailableCopy(status: PublicAdminInvitation['status']) {
  if (status === 'expired') {
    return {
      title: 'Admin invitation expired',
      body: 'Ask the SheHealy administrator who invited you to send a new link.',
    };
  }

  if (status === 'accepted') {
    return {
      title: 'Admin account already created',
      body: 'This invitation has already been used. Sign in to continue to the Admin Portal.',
    };
  }

  return {
    title: 'Admin invitation revoked',
    body: 'This link is no longer active. Contact a SheHealy administrator if you still need access.',
  };
}

export default function AdminInvitationAcceptPage({ token }: Props) {
  const [invitation, setInvitation] = useState<PublicAdminInvitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const passwordIsLongEnough = password.length >= 12;
  const passwordsMatch = confirmation.length > 0 && password === confirmation;
  const canSubmit = passwordIsLongEnough && passwordsMatch;

  useEffect(() => {
    const controller = new AbortController();

    async function loadInvitation() {
      try {
        const response = await fetch(
          `/api/admin/invitations/accept?token=${encodeURIComponent(token)}`,
          { method: 'GET', cache: 'no-store', signal: controller.signal }
        );
        const data = (await response.json()) as {
          invitation?: PublicAdminInvitation;
          error?: string;
        };

        if (!response.ok || !data.invitation) {
          throw new Error(data.error || 'This admin invitation is unavailable.');
        }

        setInvitation(data.invitation);
      } catch (caughtError) {
        if (caughtError instanceof DOMException && caughtError.name === 'AbortError') {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'This admin invitation is unavailable.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadInvitation();
    return () => controller.abort();
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!canSubmit) {
      setError(
        !passwordIsLongEnough
          ? 'Your password must contain at least 12 characters.'
          : 'The passwords do not match.'
      );
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/admin/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = (await response.json()) as { success?: true; error?: string };

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to create your admin account.');
      }

      setComplete(true);
      setPassword('');
      setConfirmation('');
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to create your admin account.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const unavailableCopy = invitation ? getUnavailableCopy(invitation.status) : null;

  return (
    <main className={styles.page}>
      <section className={styles.card} aria-live="polite">
        <header className={styles.cardHeader}>
          <div className={styles.brandMark}>S</div>
          <div>
            <p className={styles.brand}>SheHealy</p>
            <p className={styles.portalLabel}>Admin Portal</p>
          </div>
        </header>

        {loading ? (
          <div className={styles.loadingState} role="status">
            <span className={styles.spinner} aria-hidden="true" />
            <p>Validating your admin invitation…</p>
          </div>
        ) : null}

        {!loading && complete && invitation ? (
          <div className={`${styles.stateContent} ${styles.centeredState}`.trim()}>
            <div className={`${styles.stateIcon} ${styles.successIcon}`.trim()}>
              <CheckIcon />
            </div>
            <p className={styles.eyebrow}>Access activated</p>
            <h1 className={styles.title}>Admin account created</h1>
            <p className={styles.intro}>
              Sign in with <strong>{invitation.email}</strong> to open the SheHealy Admin Portal.
            </p>
            <Link className={styles.primaryAction} href="/admin/login">
              Continue to Admin Portal
            </Link>
            <p className={styles.completionNote}>
              Your invitation link is now closed and cannot be reused.
            </p>
          </div>
        ) : null}

        {!loading && !complete && invitation?.status === 'pending' ? (
          <div className={styles.stateContent}>
            <div className={styles.stateIcon}>
              <ShieldIcon />
            </div>
            <p className={styles.eyebrow}>Administrator invitation</p>
            <h1 className={styles.title}>Set up your admin account</h1>
            <p className={styles.intro}>
              You’ve been invited to manage SheHealy. Create a password to activate your access.
            </p>

            <div className={styles.accountSummary}>
              <div>
                <span>Administrator</span>
                <strong>{invitation.full_name}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{invitation.email}</strong>
              </div>
              <div>
                <span>Invitation expires</span>
                <strong>{formatExpiry(invitation.expires_at)}</strong>
              </div>
            </div>

            <form className={styles.form} onSubmit={submit}>
              <label className={styles.field}>
                <span>Password</span>
                <div className={styles.passwordField}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    autoFocus
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </label>
              <label className={styles.field}>
                <span>Confirm password</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                />
              </label>
              <div className={styles.passwordChecks} aria-live="polite">
                <span className={passwordIsLongEnough ? styles.checkComplete : ''}>
                  <CheckIcon /> 12+ characters
                </span>
                <span className={passwordsMatch ? styles.checkComplete : ''}>
                  <CheckIcon /> Passwords match
                </span>
              </div>
              {error ? <p className={styles.error} role="alert">{error}</p> : null}
              <button className={styles.primaryAction} type="submit" disabled={submitting}>
                {submitting ? 'Activating access…' : 'Activate admin access'}
              </button>
            </form>

            <p className={styles.securityNote}>
              Admin access includes sensitive platform data. Use a password unique to SheHealy.
            </p>
          </div>
        ) : null}

        {!loading && !complete && invitation && invitation.status !== 'pending' && unavailableCopy ? (
          <div className={styles.stateContent}>
            <div className={styles.stateIcon}>
              <ShieldIcon />
            </div>
            <p className={styles.eyebrow}>Administrator invitation</p>
            <h1 className={styles.title}>{unavailableCopy.title}</h1>
            <p className={styles.intro}>{unavailableCopy.body}</p>
            {invitation.status === 'accepted' ? (
              <Link className={styles.primaryAction} href="/admin/login">
                Go to Admin Portal
              </Link>
            ) : null}
          </div>
        ) : null}

        {!loading && !invitation && error ? (
          <div className={styles.stateContent}>
            <div className={styles.stateIcon}>
              <ShieldIcon />
            </div>
            <p className={styles.eyebrow}>Administrator invitation</p>
            <h1 className={styles.title}>Invitation not found</h1>
            <p className={styles.intro} role="alert">{error}</p>
          </div>
        ) : null}
      </section>
    </main>
  );
}
