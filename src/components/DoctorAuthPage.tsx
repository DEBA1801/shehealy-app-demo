'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import DoctorProfileEditor, {
  createEmptyDoctorProfileFormValue,
  type DoctorProfileFormValue,
} from '@/src/components/DoctorProfileEditor';
import styles from '@/src/components/DoctorAuthPage.module.css';
import { supabase } from '@/lib/supabase';

type AuthMode = 'signin' | 'signup';
type AuthStep = 'auth' | 'onboarding' | 'check-email';

type DoctorMeResponse =
  | {
      authenticated: true;
      user: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      profile_complete: boolean;
      profile: {
        slug: string;
        license_number: string;
        years_experience: number;
        bio: string;
        languages: string[];
        consultation_modes: string[];
        verification_status: string;
        is_accepting_patients: boolean;
        fee_amount: number | null;
        fee_currency: string | null;
        specializations: Array<{
          id: number;
          name: string;
          code: string;
          is_primary: boolean;
        }>;
      } | null;
      available_specializations: Array<{
        id: number;
        name: string;
        code: string;
      }>;
    }
  | {
      authenticated: false;
      error: string;
    };

type DoctorOnboardingResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

type DoctorAuthPageProps = {
  nextPath?: string;
};

function normalizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/doctor';
  }

  return nextPath;
}

function mapProfileToFormValue(profile: Extract<DoctorMeResponse, { authenticated: true }>['profile'], fullName: string): DoctorProfileFormValue {
  if (!profile) {
    return createEmptyDoctorProfileFormValue(fullName);
  }

  const primarySpecialization =
    profile.specializations.find((entry) => entry.is_primary) ?? profile.specializations[0];

  return {
    fullName,
    licenseNumber: profile.license_number,
    yearsExperience: String(profile.years_experience ?? ''),
    bio: profile.bio,
    languages: profile.languages.join(', '),
    specializationIds: profile.specializations.map((entry) => entry.id),
    primarySpecializationId: primarySpecialization?.id ?? null,
    consultationModes: profile.consultation_modes as DoctorProfileFormValue['consultationModes'],
    feeAmount: profile.fee_amount ? String(profile.fee_amount) : '',
    feeCurrency: profile.fee_currency ?? 'INR',
    isAcceptingPatients: profile.is_accepting_patients,
  };
}

export default function DoctorAuthPage({ nextPath }: DoctorAuthPageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(() => normalizeNextPath(nextPath), [nextPath]);

  const [mode, setMode] = useState<AuthMode>('signup');
  const [step, setStep] = useState<AuthStep>('auth');
  const [loading, setLoading] = useState(true);
  const [authPending, setAuthPending] = useState(false);
  const [profilePending, setProfilePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profileValue, setProfileValue] = useState<DoctorProfileFormValue>(
    createEmptyDoctorProfileFormValue()
  );
  const [specializationOptions, setSpecializationOptions] = useState<
    Extract<DoctorMeResponse, { authenticated: true }>['available_specializations']
  >([]);

  useEffect(() => {
    let active = true;

    async function hydrateDoctorState() {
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

        const response = await fetch('/api/doctor/me', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const data = (await response.json()) as DoctorMeResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !data.authenticated) {
          setError('Your session expired. Please sign in again.');
          setLoading(false);
          return;
        }

        setEmail(data.user.email ?? '');
        setProfileValue(mapProfileToFormValue(data.profile, data.user.full_name ?? ''));
        setSpecializationOptions(data.available_specializations);

        if (data.profile_complete) {
          router.replace(resolvedNextPath);
          return;
        }

        setStep('onboarding');
        setInfo('Finish your doctor profile so you can list your services on SheHealy.');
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

    void hydrateDoctorState();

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

        const response = await fetch('/api/doctor/me', {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
          },
        });

        const doctorData = (await response.json()) as DoctorMeResponse;

        if (!response.ok || !doctorData.authenticated) {
          throw new Error(
            !response.ok && 'error' in doctorData
              ? doctorData.error
              : 'Unable to load your doctor profile.'
          );
        }

        setProfileValue(
          mapProfileToFormValue(
            doctorData.profile,
            doctorData.user.full_name ?? profileValue.fullName
          )
        );

        if (doctorData.profile_complete) {
          router.replace(resolvedNextPath);
          return;
        }

        setStep('onboarding');
        setInfo('Welcome back. Complete your doctor profile to list your services.');
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: profileValue.fullName.trim(),
            role: 'doctor',
          },
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      if (!data.session?.access_token) {
        setStep('check-email');
        setInfo(
          'Your doctor account was created. Please confirm your email, then sign in to finish your listing.'
        );
        return;
      }

      setStep('onboarding');
      setInfo('Your account is ready. Complete your doctor profile to go live on SheHealy.');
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

  async function handleProfileSubmit(value: DoctorProfileFormValue) {
    setProfilePending(true);
    setError(null);
    setInfo(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error('Please sign in again to finish onboarding.');
      }

      const response = await fetch('/api/doctor/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          full_name: value.fullName.trim(),
          license_number: value.licenseNumber.trim(),
          years_experience: Number(value.yearsExperience),
          bio: value.bio.trim(),
          languages: value.languages
            .split(',')
            .map((entry) => entry.trim())
            .filter(Boolean),
          specialization_ids: value.specializationIds,
          primary_specialization_id: value.primarySpecializationId,
          consultation_modes: value.consultationModes,
          fee_amount: value.feeAmount.trim() ? Number(value.feeAmount) : null,
          fee_currency: value.feeCurrency.trim() || 'INR',
          is_accepting_patients: value.isAcceptingPatients,
        }),
      });

      const data = (await response.json()) as DoctorOnboardingResponse;

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to save your doctor profile.'
        );
      }

      router.replace(resolvedNextPath);
    } finally {
      setProfilePending(false);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Doctor Portal</p>
            <h1 className={styles.title}>Join SheHealy as a verified doctor</h1>
            <p className={styles.body}>
              Register, set up your professional profile, and list the services you
              want patients to discover on the platform.
            </p>
          </div>
          <div className={styles.heroActions}>
            <Link className={styles.secondaryAction} href="/patient/doctors">
              View patient-facing directory
            </Link>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading doctor portal</h2>
            <p className={styles.sectionBody}>
              Checking your session and profile setup state.
            </p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Account issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && info ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Doctor setup</h2>
            <p className={styles.sectionBody}>{info}</p>
          </section>
        ) : null}

        {!loading && step === 'auth' ? (
          <section className={styles.authCard}>
            <div className={styles.modeSwitch}>
              <button
                className={`${styles.modeButton} ${
                  mode === 'signup' ? styles.modeButtonActive : ''
                }`.trim()}
                type="button"
                onClick={() => setMode('signup')}
              >
                Sign up
              </button>
              <button
                className={`${styles.modeButton} ${
                  mode === 'signin' ? styles.modeButtonActive : ''
                }`.trim()}
                type="button"
                onClick={() => setMode('signin')}
              >
                Sign in
              </button>
            </div>

            <form className={styles.authForm} onSubmit={handleAuthSubmit}>
              <label className={styles.field}>
                <span className={styles.label}>Email</span>
                <input
                  className={styles.input}
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="doctor@example.com"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Password</span>
                <input
                  className={styles.input}
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 6 characters"
                />
              </label>

              {mode === 'signup' ? (
                <label className={styles.field}>
                  <span className={styles.label}>Full name</span>
                  <input
                    className={styles.input}
                    value={profileValue.fullName}
                    onChange={(event) =>
                      setProfileValue((current) => ({
                        ...current,
                        fullName: event.target.value,
                      }))
                    }
                    placeholder="Dr. Jane Doe"
                  />
                </label>
              ) : null}

              <button className={styles.primaryAction} type="submit" disabled={authPending}>
                {authPending
                  ? 'Preparing account...'
                  : mode === 'signup'
                    ? 'Create doctor account'
                    : 'Continue to doctor portal'}
              </button>
            </form>
          </section>
        ) : null}

        {!loading && step === 'onboarding' ? (
          <section className={styles.profileCard}>
            <div className={styles.cardHeader}>
              <div>
                <p className={styles.kicker}>Onboarding</p>
                <h2 className={styles.sectionTitle}>Profile and services listing</h2>
              </div>
            </div>
            <DoctorProfileEditor
              initialValue={profileValue}
              specializationOptions={specializationOptions}
              submitLabel="Save doctor profile"
              pending={profilePending}
              onSubmit={handleProfileSubmit}
            />
          </section>
        ) : null}

        {!loading && step === 'check-email' ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Confirm your email</h2>
            <p className={styles.sectionBody}>
              Once you confirm your email, sign in here again to complete your doctor
              profile and service listing.
            </p>
          </section>
        ) : null}
      </div>
    </main>
  );
}
