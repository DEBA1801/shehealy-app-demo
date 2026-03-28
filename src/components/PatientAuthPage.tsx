'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import styles from '@/src/components/PatientAuthPage.module.css';

type AuthMode = 'signin' | 'signup';
type AuthStep = 'auth' | 'onboarding' | 'check-email';

type PatientMeResponse =
  | {
      authenticated: true;
      user: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      profile_complete: boolean;
      profile: {
        consent_to_ai: boolean;
        consent_to_data_processing: boolean;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

type PatientOnboardingResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

type PatientAuthPageProps = {
  nextPath?: string;
};

function normalizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/saheli-session';
  }

  return nextPath;
}

export default function PatientAuthPage({
  nextPath,
}: PatientAuthPageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(() => normalizeNextPath(nextPath), [nextPath]);

  const [mode, setMode] = useState<AuthMode>('signup');
  const [step, setStep] = useState<AuthStep>('auth');
  const [loading, setLoading] = useState(true);
  const [authPending, setAuthPending] = useState(false);
  const [onboardingPending, setOnboardingPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [consentToAi, setConsentToAi] = useState(false);
  const [consentToDataProcessing, setConsentToDataProcessing] = useState(false);

  useEffect(() => {
    let active = true;

    async function hydratePatientState() {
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

        const response = await fetch('/api/patient/me', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const data = (await response.json()) as PatientMeResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !data.authenticated) {
          setError('Your session expired. Please sign in again.');
          setLoading(false);
          return;
        }

        setEmail(data.user.email ?? '');
        setFullName(data.user.full_name ?? '');

        if (data.profile_complete) {
          router.replace(resolvedNextPath);
          return;
        }

        if (data.profile) {
          setConsentToAi(data.profile.consent_to_ai);
          setConsentToDataProcessing(data.profile.consent_to_data_processing);
        }

        setStep('onboarding');
        setInfo('Finish your patient onboarding so Saheli can personalize the support flow.');
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading your account.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void hydratePatientState();

    return () => {
      active = false;
    };
  }, [resolvedNextPath, router]);

  async function handleAuthSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthPending(true);
    setError(null);
    setInfo(null);

    try {
      if (!email.trim() || !password.trim()) {
        throw new Error('Email and password are required.');
      }

      if (mode === 'signup' && !fullName.trim()) {
        throw new Error('Please add your name so we can personalize the experience.');
      }

      if (mode === 'signin') {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          throw signInError;
        }

        if (!data.session?.access_token) {
          throw new Error('Unable to start your session. Please try again.');
        }

        const response = await fetch('/api/patient/me', {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
          },
        });

        const patientData = (await response.json()) as PatientMeResponse;

        if (!response.ok || !patientData.authenticated) {
          throw new Error(
            !response.ok && 'error' in patientData
              ? patientData.error
              : 'Unable to load your patient profile.'
          );
        }

        setFullName(patientData.user.full_name ?? fullName);

        if (patientData.profile_complete) {
          router.replace(resolvedNextPath);
          return;
        }

        if (patientData.profile) {
          setConsentToAi(patientData.profile.consent_to_ai);
          setConsentToDataProcessing(patientData.profile.consent_to_data_processing);
        }

        setStep('onboarding');
        setInfo('Welcome back. Finish onboarding once so we can connect your Saheli sessions to your profile.');
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      if (!data.session?.access_token) {
        setStep('check-email');
        setInfo(
          'Your account was created. Please check your email to confirm your address, then sign in to finish onboarding.'
        );
        return;
      }

      setStep('onboarding');
      setInfo('Your account is ready. Finish onboarding so you can start your Saheli session.');
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while signing you in.'
      );
    } finally {
      setAuthPending(false);
    }
  }

  async function handleOnboardingSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setOnboardingPending(true);
    setError(null);
    setInfo(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error('Please sign in again to finish onboarding.');
      }

      const response = await fetch('/api/patient/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          consent_to_ai: consentToAi,
          consent_to_data_processing: consentToDataProcessing,
        }),
      });

      const data = (await response.json()) as PatientOnboardingResponse;

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to save your onboarding details.'
        );
      }

      router.replace(resolvedNextPath);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while saving onboarding.'
      );
    } finally {
      setOnboardingPending(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setStep('auth');
    setConsentToAi(false);
    setConsentToDataProcessing(false);
    setPassword('');
    setInfo(null);
    setError(null);
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.panel}>
          <div>
            <p className={styles.eyebrow}>Patient Access</p>
            <h1 className={styles.title}>A calmer start to your Saheli journey</h1>
            <p className={styles.body}>
              Sign in as a patient, complete a short onboarding step, and your
              check-ins and Saheli conversations will stay connected to you instead
              of a temporary test profile.
            </p>
          </div>

          <div className={styles.featureList}>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Secure patient identity</h2>
              <p className={styles.featureBody}>
                Assessment sessions and AI chats stay tied to the right patient
                account.
              </p>
            </div>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Guided onboarding</h2>
              <p className={styles.featureBody}>
                Consent and profile setup happen once, so Saheli can support you
                with the right context afterwards.
              </p>
            </div>
            <div className={styles.featureCard}>
              <h2 className={styles.featureTitle}>Smooth continuation</h2>
              <p className={styles.featureBody}>
                Once you’re ready, you’ll continue straight into your Saheli
                session at {resolvedNextPath}.
              </p>
            </div>
          </div>
        </section>

        <section className={styles.formCard}>
          {loading ? (
            <>
              <div className={styles.formHeader}>
                <h2 className={styles.formTitle}>Preparing your access</h2>
                <p className={styles.formSubtext}>
                  Checking whether you already have a patient account and onboarding
                  profile.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className={styles.formHeader}>
                <h2 className={styles.formTitle}>
                  {step === 'auth'
                    ? mode === 'signup'
                      ? 'Create your patient account'
                      : 'Sign in to continue'
                    : step === 'onboarding'
                      ? 'Finish patient onboarding'
                      : 'Check your email'}
                </h2>
                <p className={styles.formSubtext}>
                  {step === 'auth'
                    ? 'Use the same patient account for your sessions, chat history, and future care flow.'
                    : step === 'onboarding'
                      ? 'A short final step so we can connect Saheli sessions to your patient profile.'
                      : 'Open the confirmation email from Supabase, verify your address, then come back and sign in.'}
                </p>
              </div>

              {error ? (
                <div className={`${styles.statusCard} ${styles.errorCard}`}>{error}</div>
              ) : null}

              {info ? (
                <div className={`${styles.statusCard} ${styles.infoCard}`}>{info}</div>
              ) : null}

              {step === 'auth' ? (
                <>
                  <div className={styles.modeRow}>
                    <button
                      className={`${styles.modeButton} ${
                        mode === 'signup' ? styles.modeButtonActive : ''
                      }`}
                      type="button"
                      onClick={() => setMode('signup')}
                    >
                      Sign up
                    </button>
                    <button
                      className={`${styles.modeButton} ${
                        mode === 'signin' ? styles.modeButtonActive : ''
                      }`}
                      type="button"
                      onClick={() => setMode('signin')}
                    >
                      Sign in
                    </button>
                  </div>

                  <form className={styles.form} onSubmit={handleAuthSubmit}>
                    {mode === 'signup' ? (
                      <label className={styles.field}>
                        <span className={styles.label}>Full name</span>
                        <input
                          className={styles.input}
                          type="text"
                          autoComplete="name"
                          value={fullName}
                          onChange={(event) => setFullName(event.target.value)}
                          placeholder="How should Saheli address you?"
                          disabled={authPending}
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
                        disabled={authPending}
                      />
                    </label>

                    <label className={styles.field}>
                      <span className={styles.label}>Password</span>
                      <input
                        className={styles.input}
                        type="password"
                        autoComplete={
                          mode === 'signup' ? 'new-password' : 'current-password'
                        }
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="At least 6 characters"
                        disabled={authPending}
                      />
                    </label>

                    <div className={styles.actions}>
                      <button
                        className={styles.primaryButton}
                        type="submit"
                        disabled={authPending}
                      >
                        {authPending
                          ? mode === 'signup'
                            ? 'Creating account...'
                            : 'Signing in...'
                          : mode === 'signup'
                            ? 'Create patient account'
                            : 'Sign in'}
                      </button>
                    </div>
                  </form>
                </>
              ) : null}

              {step === 'onboarding' ? (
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
                        I consent to Saheli using my assessment and chat context to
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
                        I consent to SheHealy securely storing and processing my
                        patient data for sessions, summaries, and future care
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
                      {onboardingPending ? 'Saving onboarding...' : 'Complete onboarding'}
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

              {step === 'check-email' ? (
                <div className={styles.form}>
                  <p className={styles.helperText}>
                    Once your email is confirmed, return here and sign in to finish
                    your patient onboarding and continue to Saheli.
                  </p>
                  <div className={styles.actions}>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={() => setStep('auth')}
                    >
                      Back to sign in
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
