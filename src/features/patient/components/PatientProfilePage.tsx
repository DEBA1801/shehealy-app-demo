'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import styles from '@/src/features/patient/components/PatientProfilePage.module.css';
import { buildAuthHref } from '@/src/shared/lib/authRouting';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';
import {
  PATIENT_CONSULTATION_GENDER_OPTIONS,
  type PatientConsultationGender,
} from '@/src/features/patient/lib/patientProfile';

type PatientMeResponse =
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
        gender: PatientConsultationGender | null;
        gender_self_describe: string | null;
        phone_number: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

type PatientProfileResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

type PatientProfilePageProps = {
  nextPath?: string;
};

function normalizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/patient';
  }

  if (
    nextPath === '/patient' ||
    nextPath.startsWith('/patient/') ||
    nextPath === '/chat' ||
    nextPath.startsWith('/chat?') ||
    nextPath === '/saheli-session' ||
    nextPath.startsWith('/saheli-session?')
  ) {
    return nextPath;
  }

  return '/patient';
}

export default function PatientProfilePage({ nextPath }: PatientProfilePageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(() => normalizeNextPath(nextPath), [nextPath]);
  const isBookingRedirect = resolvedNextPath.startsWith('/patient/doctors');
  const currentPath = useMemo(
    () =>
      nextPath ? `/patient/profile?next=${encodeURIComponent(nextPath)}` : '/patient/profile',
    [nextPath]
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<PatientConsultationGender | ''>('');
  const [genderSelfDescribe, setGenderSelfDescribe] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  useEffect(() => {
    let active = true;

    async function hydratePatientProfile() {
      setLoading(true);
      setError(null);

      try {
        const data: Extract<PatientMeResponse, { authenticated: true }> = await clientAuthedFetchJson(
          '/api/patient/me',
          {
            onMissingSession: () => {
              router.replace(buildAuthHref({ nextPath: currentPath, type: 'patient' }));
            },
            defaultErrorMessage: 'Unable to load your patient profile.',
          },
        );

        if (!active) {
          return;
        }

        if (!data.profile_complete) {
          router.replace(`/patient/onboarding?next=${encodeURIComponent(resolvedNextPath)}`);
          return;
        }

        setFullName(data.user.full_name ?? '');
        setEmail(data.user.email ?? '');
        setDateOfBirth(data.consultation_profile?.date_of_birth ?? '');
        setGender(data.consultation_profile?.gender ?? '');
        setGenderSelfDescribe(data.consultation_profile?.gender_self_describe ?? '');
        setPhoneNumber(data.consultation_profile?.phone_number ?? '');
        setInfo(
          isBookingRedirect
            ? 'Add these consultation details once so doctor booking can continue smoothly.'
            : 'Keep these details up to date so future doctor consultations have the right context.'
        );
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading your profile.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void hydratePatientProfile();

    return () => {
      active = false;
    };
  }, [currentPath, isBookingRedirect, resolvedNextPath, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setInfo(null);

    try {
      const data = (await clientAuthedFetchJson('/api/patient/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        defaultErrorMessage: 'Failed to save your consultation profile.',
        body: JSON.stringify({
          full_name: fullName.trim(),
          date_of_birth: dateOfBirth,
          gender: gender || null,
          gender_self_describe: gender === 'self_describe' ? genderSelfDescribe.trim() : null,
          phone_number: phoneNumber.trim(),
        }),
      })) as PatientProfileResponse;

      if ('error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to save your consultation profile.'
        );
      }

      router.replace(resolvedNextPath);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while saving your profile.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Patient Profile</p>
            <h1 className={styles.title}>{fullName.trim() || 'Your patient profile'}</h1>
            {email ? <p className={styles.profileEmail}>{email}</p> : null}
            <p className={styles.body}>
              We only ask for the essentials a doctor needs before a consultation
            </p>
          </div>

          <div className={styles.heroNote}>
            <p className={styles.noteTitle}>Why this appears now</p>
            <p className={styles.noteBody}>
              Your Saheli check-ins and reports can stay lightweight. These details are only
              required once you move into doctor consultation.
            </p>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.formHeader}>
            <div>
              <p className={styles.kicker}>
                {loading ? 'Preparing profile' : 'Consultation profile'}
              </p>
              <h2 className={styles.formTitle}>Complete your consultation-ready details</h2>
              <p className={styles.formBody}>
                Age is calculated from your date of birth and shared with doctors as part of your
                consultation profile.
              </p>
            </div>
            <Link className={styles.secondaryLink} href={resolvedNextPath}>
              {isBookingRedirect ? 'Back to booking' : 'Back to patient portal'}
            </Link>
          </div>

          {error ? <div className={`${styles.statusCard} ${styles.errorCard}`}>{error}</div> : null}
          {info ? <div className={`${styles.statusCard} ${styles.infoCard}`}>{info}</div> : null}

          {!loading ? (
            <form className={styles.form} onSubmit={handleSubmit}>
              <label className={styles.field}>
                <span className={styles.label}>Full name</span>
                <input
                  className={styles.input}
                  type="text"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  disabled={saving}
                  required
                />
              </label>

              <div className={styles.grid}>
                <label className={styles.field}>
                  <span className={styles.label}>Date of birth</span>
                  <input
                    className={styles.input}
                    type="date"
                    value={dateOfBirth}
                    onChange={(event) => setDateOfBirth(event.target.value)}
                    disabled={saving}
                    required
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.label}>Phone number</span>
                  <input
                    className={styles.input}
                    type="tel"
                    value={phoneNumber}
                    onChange={(event) => setPhoneNumber(event.target.value)}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                    disabled={saving}
                    required
                  />
                </label>
              </div>

              <label className={styles.field}>
                <span className={styles.label}>Gender</span>
                <select
                  className={styles.input}
                  value={gender}
                  onChange={(event) =>
                    setGender((event.target.value as PatientConsultationGender | '') || '')
                  }
                  disabled={saving}
                  required
                >
                  <option value="">Select gender</option>
                  {PATIENT_CONSULTATION_GENDER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              {gender === 'self_describe' ? (
                <label className={styles.field}>
                  <span className={styles.label}>How would you like to describe your gender?</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={genderSelfDescribe}
                    onChange={(event) => setGenderSelfDescribe(event.target.value)}
                    placeholder="Enter your preferred description"
                    disabled={saving}
                    required
                  />
                </label>
              ) : null}

              <div className={styles.actions}>
                <button className={styles.primaryButton} type="submit" disabled={saving}>
                  {saving ? 'Saving profile...' : 'Save consultation profile'}
                </button>
                <Link className={styles.secondaryButton} href={resolvedNextPath}>
                  Cancel
                </Link>
              </div>
            </form>
          ) : (
            <div className={styles.loadingState}>
              <p className={styles.formBody}>Checking your account and saved consultation details.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
