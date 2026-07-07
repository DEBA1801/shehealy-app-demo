'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { User, Calendar, Check, LogOut, ExternalLink, AlertCircle, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import HealerProfileEditor, {
  createEmptyHealerProfileFormValue,
  type HealerProfileFormValue,
} from './HealerProfileEditor.tsx';
import HealerAvailabilityPage from './HealerAvailabilityPage';
import {
  buildAuthHref,
  buildOnboardingHref,
  resolveAuthenticatedDestination,
} from '@/src/shared/lib/authRouting';
import {
  clientAuthedFetchJson,
  getClientAccessToken,
  getClientSession,
} from '@/src/shared/lib/clientSession';
import { performGlobalSignOut } from '@/src/shared/lib/clientSignOut';
import { normalizeOtpPhoneNumber } from '@/src/shared/lib/authOtp';
import { sanitizeHealerProfileConsultationModes } from '../lib/healerConsultationModes.ts';
import { beautifyErrorMessage } from '../lib/healerError';
import type { HealerEducationEntry } from '@/src/features/healer/lib/healerAuth';
import type { HealerSalutation } from '@/src/shared/lib/healerName';
import type { HealerSpecialization } from '@/src/shared/lib/healerSpecialization';
import styles from './HealerAuthPage.module.css';

type HealerMeResponse =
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
        photo_path: string | null;
        photo_url: string | null;
        phone_number: string | null;
        salutation: HealerSalutation;
        specialization: HealerSpecialization | null;
        license_number: string | null;
        years_experience: number;
        bio: string;
        languages: string[];
        education: HealerEducationEntry[];
        consultation_modes: string[];
        verification_status: string;
        is_accepting_healies: boolean;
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
      recurring_availability?: {
        weekdays: number[];
        start_time: string;
        end_time: string;
        timezone: string;
        mode: string;
        location_label: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

type HealerOnboardingResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

type HealerPhotoUploadResponse =
  | {
      success: true;
      photo_path: string;
      photo_url: string;
    }
  | {
      error: string;
    };

type HealerAuthPageProps = {
  nextPath?: string;
};

function normalizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/healer';
  }

  return nextPath;
}

function resolvePrefilledPhoneNumber(
  profilePhoneNumber: string | null | undefined,
  fallbackPhoneNumber: string | null | undefined
): string {
  return (
    normalizeOtpPhoneNumber(profilePhoneNumber) ??
    normalizeOtpPhoneNumber(fallbackPhoneNumber) ??
    ''
  );
}

function createHealerProfileFormValue(
  profile: Extract<HealerMeResponse, { authenticated: true }>['profile'],
  fullName: string,
  fallbackPhoneNumber?: string | null
): HealerProfileFormValue {
  if (!profile) {
    const emptyValue = createEmptyHealerProfileFormValue(fullName);

    return {
      ...emptyValue,
      phoneNumber: resolvePrefilledPhoneNumber(null, fallbackPhoneNumber),
    };
  }

  const primarySpecialization =
    profile.specializations.find((entry) => entry.is_primary) ?? profile.specializations[0];

  return {
    salutation: profile.salutation,
    specialization: profile.specialization ?? "",
    fullName,
    photoPath: profile.photo_path,
    photoUrl: profile.photo_url,
    phoneNumber: resolvePrefilledPhoneNumber(
      profile.phone_number,
      fallbackPhoneNumber
    ),
    licenseNumber: profile.license_number ?? "",
    yearsExperience: String(profile.years_experience ?? ''),
    bio: profile.bio,
    languages: profile.languages.join(', '),
    education: profile.education ?? [],
    specializationIds: profile.specializations.map((entry) => entry.id),
    primarySpecializationId: primarySpecialization?.id ?? null,
    consultationModes: sanitizeHealerProfileConsultationModes(
      profile.consultation_modes
    ),
    feeAmount: profile.fee_amount ? String(profile.fee_amount) : '',
    isAcceptingHealies: profile.is_accepting_healies,
  };
}

export default function HealerAuthPage({ nextPath }: HealerAuthPageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(() => normalizeNextPath(nextPath), [nextPath]);

  const [step, setStep] = useState<'profile' | 'availability'>('profile');
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profilePending, setProfilePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [profileValue, setProfileValue] = useState<HealerProfileFormValue>(
    createEmptyHealerProfileFormValue()
  );
  const [specializationOptions, setSpecializationOptions] = useState<
    Extract<HealerMeResponse, { authenticated: true }>['available_specializations']
  >([]);

  useEffect(() => {
    let active = true;

    async function hydrateHealerState() {
      setLoading(true);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          router.replace(buildAuthHref({ nextPath: resolvedNextPath, type: 'healer' }));
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: session.access_token,
          userRole: session.user.user_metadata?.role,
          userEmail: session.user.email,
          nextPath: resolvedNextPath,
          typeHint: 'healer',
        });

        if (destination !== buildOnboardingHref('healer', resolvedNextPath)) {
          router.replace(destination);
          return;
        }

        const data = (await clientAuthedFetchJson('/api/healer/me', {
          defaultErrorMessage: 'Unable to load your healer onboarding state.',
        })) as HealerMeResponse;

        if (!active) {
          return;
        }

        if (!data.authenticated) {
          throw new Error('Unable to load your healer onboarding state.');
        }

        const pendingPhoneNumber =
          typeof session.user.user_metadata?.pending_phone_number === 'string'
            ? session.user.user_metadata.pending_phone_number
            : null;

        setProfileValue(
          createHealerProfileFormValue(
            data.profile,
            data.user.full_name ?? '',
            pendingPhoneNumber
          )
        );

        if (data.profile) {
          setHasSavedProfile(true);
          if (!data.recurring_availability) {
            setStep('availability');
            setInfo('Please share your availability with us.');
          } else {
            setStep('profile');
            setInfo('Complete your healer profile so you can list your services on SheHealy.');
          }
        } else {
          setHasSavedProfile(false);
          setStep('profile');
          setInfo('Complete your healer profile so you can list your services on SheHealy.');
        }
        setRegisteredEmail(data.user.email ?? null);
        setSpecializationOptions(data.available_specializations);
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

    void hydrateHealerState();

    return () => {
      active = false;
    };
  }, [resolvedNextPath, router]);

  async function handleProfileSubmit(value: HealerProfileFormValue) {
    setProfilePending(true);
    setError(null);
    setInfo(null);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        throw new Error('Please sign in again to finish onboarding.');
      }

      const data = (await clientAuthedFetchJson('/api/healer/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        defaultErrorMessage: 'Failed to save your healer profile.',
        body: JSON.stringify({
          full_name: value.fullName.trim(),
          salutation: value.salutation,
          specialization: value.specialization,
          photo_path: value.photoPath,
          phone_number: value.phoneNumber.trim(),
          license_number: value.licenseNumber.trim(),
          years_experience: Number(value.yearsExperience),
          bio: value.bio.trim(),
          languages: value.languages
            .split(',')
            .map((entry) => entry.trim())
            .filter(Boolean),
          education: value.education,
          specialization_ids: value.specializationIds,
          primary_specialization_id: value.primarySpecializationId,
          consultation_modes: sanitizeHealerProfileConsultationModes(
            value.consultationModes
          ),
          fee_amount: value.feeAmount.trim() ? Number(value.feeAmount) : null,
          fee_currency: 'INR',
          is_accepting_healies: value.isAcceptingHealies,
        }),
      })) as HealerOnboardingResponse;

      if ('error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to save your healer profile.'
        );
      }

      setHasSavedProfile(true);
      setStep('availability');
      setInfo('Please share your availability with us.');
    } catch (caughtError) {
      setError(
        beautifyErrorMessage(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while saving your profile.'
        )
      );
    } finally {
      setProfilePending(false);
    }
  }

  async function handlePhotoUpload(file: File) {
    const accessToken = await getClientAccessToken();

    if (!accessToken) {
      throw new Error('Please sign in again to upload your photo.');
    }

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/healer/photo', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });
    const data = (await response.json()) as HealerPhotoUploadResponse;

    if (!response.ok || 'error' in data) {
      throw new Error(
        'error' in data ? data.error : 'Failed to upload the healer photo.'
      );
    }

    return {
      photoPath: data.photo_path,
      photoUrl: data.photo_url,
    };
  }

  async function handleSignOut() {
    await performGlobalSignOut();
    router.replace(buildAuthHref({ nextPath: resolvedNextPath, type: 'healer' }));
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Healer Onboarding</p>
            <h1 className={styles.title}>
              {profileValue.fullName.trim() || 'Finish your healer profile'}
            </h1>
            {registeredEmail ? <p className={styles.profileEmail}>{registeredEmail}</p> : null}
            <p className={styles.body}>
              Complete your professional listing, services, and credentials so your
              SheHealy healer portal is ready for review.
            </p>
          </div>
          <div className={styles.heroActions}>
            <Link className={styles.secondaryAction} href="/healie/healers">
              <span>View directory</span>
              <ExternalLink size={14} style={{ marginLeft: '6px' }} />
            </Link>
            <button className={styles.primaryAction} type="button" onClick={() => void handleSignOut()}>
              <span>Use another account</span>
              <LogOut size={14} style={{ marginLeft: '6px' }} />
            </button>
          </div>
        </section>

        {!loading && (
          <div className={styles.stepperContainer}>
            <div className={styles.stepper}>
              <button
                type="button"
                className={`${styles.stepItem} ${step === 'profile' ? styles.stepActive : styles.stepDone} ${step === 'availability' ? styles.stepClickable : ''}`}
                onClick={() => {
                  if (step === 'availability') {
                    setError(null);
                    setStep('profile');
                    setInfo('Complete your healer profile so you can list your services on SheHealy.');
                  }
                }}
                disabled={step === 'profile'}
                aria-current={step === 'profile' ? 'step' : undefined}
              >
                <div className={styles.stepCircle}>
                  {step === 'availability' ? <Check size={18} strokeWidth={3} /> : <User size={18} />}
                </div>
                <div className={styles.stepContent}>
                  <span className={styles.stepNumber}>Step 1</span>
                  <span className={styles.stepTitle}>Profile & Services</span>
                </div>
              </button>
              
              <div className={`${styles.stepLine} ${step === 'availability' ? styles.stepLineActive : ''}`} />
              
              <button
                type="button"
                className={`${styles.stepItem} ${step === 'availability' ? styles.stepActive : styles.stepPending} ${step === 'profile' && hasSavedProfile ? styles.stepClickable : ''}`}
                onClick={() => {
                  if (step === 'profile' && hasSavedProfile) {
                    setError(null);
                    setStep('availability');
                    setInfo('Please share your availability with us.');
                  }
                }}
                disabled={step === 'availability' || !hasSavedProfile}
                aria-current={step === 'availability' ? 'step' : undefined}
              >
                <div className={styles.stepCircle}>
                  <Calendar size={18} />
                </div>
                <div className={styles.stepContent}>
                  <span className={styles.stepNumber}>Step 2</span>
                  <span className={styles.stepTitle}>Availability Schedule</span>
                </div>
              </button>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          {loading ? (
            <motion.section
              key="loading"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className={styles.infoCard}
            >
              <h2 className={styles.sectionTitle}>Loading healer onboarding</h2>
              <p className={styles.sectionBody}>
                Checking your session and existing healer profile.
              </p>
            </motion.section>
          ) : null}

          {error ? (
            <motion.section
              key="error"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className={`${styles.infoCard} ${styles.errorCard}`}
            >
              <div className={styles.errorHeader}>
                <AlertCircle className={styles.errorIcon} size={20} />
                <h2 className={styles.sectionTitle}>Account issue</h2>
              </div>
              <p className={styles.sectionBody}>{error}</p>
            </motion.section>
          ) : null}

          {info && !error && step === 'profile' ? (
            <motion.section
              key="info-profile"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={styles.infoCard}
            >
              <div className={styles.infoHeader}>
                <Sparkles className={styles.infoIcon} size={20} />
                <h2 className={styles.sectionTitle}>Healer setup</h2>
              </div>
              <p className={styles.sectionBody}>{info}</p>
            </motion.section>
          ) : null}

          {info && !error && step === 'availability' ? (
            <motion.section
              key="info-availability"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={styles.infoCard}
            >
              <div className={styles.infoHeader}>
                <Sparkles className={styles.infoIcon} size={20} />
                <h2 className={styles.sectionTitle}>Healer setup</h2>
              </div>
              <p className={styles.sectionBody}>{info}</p>
            </motion.section>
          ) : null}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {!loading && step === 'profile' ? (
            <motion.section
              key="profile"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className={styles.profileCard}
            >
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Profile and services listing</h2>
                </div>
              </div>
              <HealerProfileEditor
                initialValue={profileValue}
                specializationOptions={specializationOptions}
                submitLabel="Save healer profile"
                pending={profilePending}
                showRequiredFieldMarkers
                onPhotoUpload={handlePhotoUpload}
                onSubmit={handleProfileSubmit}
              />
            </motion.section>
          ) : null}

          {!loading && step === 'availability' ? (
            <motion.section
              key="availability"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className={styles.profileCard}
            >
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Set up availability schedule</h2>
                </div>
              </div>
              <div style={{ marginTop: '1.5rem' }}>
                <HealerAvailabilityPage
                  variant="onboarding"
                  onSaveSuccess={() => {
                    setTimeout(() => {
                      router.replace(resolvedNextPath);
                    }, 1500);
                  }}
                />
              </div>
            </motion.section>
          ) : null}
        </AnimatePresence>
      </div>
    </main>
  );
}
