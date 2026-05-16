'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import DoctorProfileEditor, {
  createEmptyDoctorProfileFormValue,
  type DoctorProfileFormValue,
} from '@/src/features/doctor/components/DoctorProfileEditor';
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
import { sanitizeDoctorProfileConsultationModes } from '@/src/features/doctor/lib/doctorConsultationModes';
import styles from '@/src/features/doctor/components/DoctorAuthPage.module.css';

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
        photo_path: string | null;
        photo_url: string | null;
        phone_number: string | null;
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

type DoctorPhotoUploadResponse =
  | {
      success: true;
      photo_path: string;
      photo_url: string;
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

function mapProfileToFormValue(
  profile: Extract<DoctorMeResponse, { authenticated: true }>['profile'],
  fullName: string
): DoctorProfileFormValue {
  if (!profile) {
    return createEmptyDoctorProfileFormValue(fullName);
  }

  const primarySpecialization =
    profile.specializations.find((entry) => entry.is_primary) ?? profile.specializations[0];

  return {
    fullName,
    photoPath: profile.photo_path,
    photoUrl: profile.photo_url,
    phoneNumber: profile.phone_number ?? '',
    licenseNumber: profile.license_number,
    yearsExperience: String(profile.years_experience ?? ''),
    bio: profile.bio,
    languages: profile.languages.join(', '),
    specializationIds: profile.specializations.map((entry) => entry.id),
    primarySpecializationId: primarySpecialization?.id ?? null,
    consultationModes: sanitizeDoctorProfileConsultationModes(
      profile.consultation_modes
    ),
    feeAmount: profile.fee_amount ? String(profile.fee_amount) : '',
    isAcceptingPatients: profile.is_accepting_patients,
  };
}

export default function DoctorAuthPage({ nextPath }: DoctorAuthPageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(() => normalizeNextPath(nextPath), [nextPath]);

  const [loading, setLoading] = useState(true);
  const [profilePending, setProfilePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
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
        const session = await getClientSession();

        if (!session?.access_token) {
          router.replace(buildAuthHref({ nextPath: resolvedNextPath, type: 'doctor' }));
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: session.access_token,
          userRole: session.user.user_metadata?.role,
          userEmail: session.user.email,
          nextPath: resolvedNextPath,
          typeHint: 'doctor',
        });

        if (destination !== buildOnboardingHref('doctor', resolvedNextPath)) {
          router.replace(destination);
          return;
        }

        const data = (await clientAuthedFetchJson('/api/doctor/me', {
          defaultErrorMessage: 'Unable to load your doctor onboarding state.',
        })) as DoctorMeResponse;

        if (!active) {
          return;
        }

        if (!data.authenticated) {
          throw new Error('Unable to load your doctor onboarding state.');
        }

        setProfileValue(mapProfileToFormValue(data.profile, data.user.full_name ?? ''));
        setRegisteredEmail(data.user.email ?? null);
        setSpecializationOptions(data.available_specializations);
        setInfo('Complete your doctor profile so you can list your services on SheHealy.');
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

  async function handleProfileSubmit(value: DoctorProfileFormValue) {
    setProfilePending(true);
    setError(null);
    setInfo(null);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        throw new Error('Please sign in again to finish onboarding.');
      }

      const data = (await clientAuthedFetchJson('/api/doctor/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        defaultErrorMessage: 'Failed to save your doctor profile.',
        body: JSON.stringify({
          full_name: value.fullName.trim(),
          photo_path: value.photoPath,
          phone_number: value.phoneNumber.trim(),
          license_number: value.licenseNumber.trim(),
          years_experience: Number(value.yearsExperience),
          bio: value.bio.trim(),
          languages: value.languages
            .split(',')
            .map((entry) => entry.trim())
            .filter(Boolean),
          specialization_ids: value.specializationIds,
          primary_specialization_id: value.primarySpecializationId,
          consultation_modes: sanitizeDoctorProfileConsultationModes(
            value.consultationModes
          ),
          fee_amount: value.feeAmount.trim() ? Number(value.feeAmount) : null,
          fee_currency: 'INR',
          is_accepting_patients: value.isAcceptingPatients,
        }),
      })) as DoctorOnboardingResponse;

      if ('error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to save your doctor profile.'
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

    const response = await fetch('/api/doctor/photo', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });
    const data = (await response.json()) as DoctorPhotoUploadResponse;

    if (!response.ok || 'error' in data) {
      throw new Error(
        'error' in data ? data.error : 'Failed to upload the doctor photo.'
      );
    }

    return {
      photoPath: data.photo_path,
      photoUrl: data.photo_url,
    };
  }

  async function handleSignOut() {
    await performGlobalSignOut();
    router.replace(buildAuthHref({ nextPath: resolvedNextPath, type: 'doctor' }));
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Doctor Onboarding</p>
            <h1 className={styles.title}>
              {profileValue.fullName.trim() || 'Finish your doctor profile'}
            </h1>
            {registeredEmail ? <p className={styles.profileEmail}>{registeredEmail}</p> : null}
            <p className={styles.body}>
              Complete your professional listing, services, and credentials so your
              SheHealy doctor portal is ready for review.
            </p>
          </div>
          <div className={styles.heroActions}>
            <Link className={styles.secondaryAction} href="/patient/doctors">
              View patient-facing directory
            </Link>
            <button className={styles.primaryAction} type="button" onClick={() => void handleSignOut()}>
              Use another account
            </button>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading doctor onboarding</h2>
            <p className={styles.sectionBody}>
              Checking your session and existing doctor profile.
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

        {!loading ? (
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
              onPhotoUpload={handlePhotoUpload}
              onSubmit={handleProfileSubmit}
            />
          </section>
        ) : null}
      </div>
    </main>
  );
}
