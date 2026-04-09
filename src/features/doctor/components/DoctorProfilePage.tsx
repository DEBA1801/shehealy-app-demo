'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import DoctorProfileEditor, {
  createEmptyDoctorProfileFormValue,
  type DoctorProfileFormValue,
} from '@/src/features/doctor/components/DoctorProfileEditor';
import { DoctorPortalLoadingState } from '@/src/features/doctor/components/DoctorPortalStates';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import { sanitizeDoctorProfileConsultationModes } from '@/src/features/doctor/lib/doctorConsultationModes';
import { getClientAccessToken, getClientSession } from '@/src/shared/lib/clientSession';
import { formatDoctorDisplayName } from '@/src/shared/lib/doctorName';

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
    licenseNumber: profile.license_number,
    yearsExperience: String(profile.years_experience ?? ''),
    bio: profile.bio,
    languages: profile.languages.join(', '),
    specializationIds: profile.specializations.map((entry) => entry.id),
    primarySpecializationId: primarySpecialization?.id ?? null,
    consultationModes: sanitizeDoctorProfileConsultationModes(profile.consultation_modes),
    feeAmount: profile.fee_amount ? String(profile.fee_amount) : '',
    isAcceptingPatients: profile.is_accepting_patients,
  };
}

function getDirectoryVisibilityMessage(
  profile: NonNullable<Extract<DoctorMeResponse, { authenticated: true }>['profile']>
): string | null {
  if (!profile.is_accepting_patients) {
    return 'Your profile is hidden because accepting new patients is turned off.';
  }

  if (profile.verification_status === 'pending') {
    return 'Your profile is under review and not yet visible in the patient portal.';
  }

  if (profile.verification_status === 'rejected') {
    return 'Your profile is hidden until verification issues are updated and reviewed again.';
  }

  return null;
}

function formatVerificationStatus(status: string): string {
  switch (status) {
    case 'pending':
      return 'Under review';
    case 'verified':
      return 'Approved';
    case 'rejected':
      return 'Needs changes';
    default:
      return status.replace(/_/g, ' ');
  }
}

function getVerificationStatusClassName(status: string): string {
  switch (status) {
    case 'pending':
      return styles.statusPending;
    case 'verified':
      return styles.statusApproved;
    case 'rejected':
      return styles.statusNeedsChanges;
    default:
      return '';
  }
}

function renderVerificationStatusIcon(status: string): ReactNode {
  switch (status) {
    case 'verified':
      return (
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <circle cx="10" cy="10" r="8" fill="currentColor" opacity="0.14" />
          <path
            d="M6.4 10.2 8.9 12.7 13.8 7.8"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'pending':
      return (
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <circle
            cx="10"
            cy="10"
            r="7.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M10 6.2v4.1l2.7 1.6"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'rejected':
      return (
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path
            d="M10 3.3 17 15.7H3L10 3.3Z"
            fill="none"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
          <path
            d="M10 7.4v3.9M10 13.9h.01"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    default:
      return null;
  }
}

function toTitleCaseLabel(value: string): string {
  return value
    .split('_')
    .map((entry) => entry.charAt(0).toUpperCase() + entry.slice(1))
    .join(' ');
}

export default function DoctorProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<Extract<DoctorMeResponse, { authenticated: true }> | null>(
    null
  );
  const [specializationOptions, setSpecializationOptions] = useState<
    Extract<DoctorMeResponse, { authenticated: true }>['available_specializations']
  >([]);

  useEffect(() => {
    let active = true;

    async function loadDoctorProfilePage() {
      setLoading(true);
      setError(null);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          router.replace('/auth?type=doctor&next=%2Fdoctor%2Fprofile');
          return;
        }

        const accessToken = session.access_token;
        const response = await fetch('/api/doctor/me', {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        const data = (await response.json()) as DoctorMeResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !data.authenticated) {
          throw new Error(
            !response.ok && 'error' in data ? data.error : 'Failed to load doctor profile.'
          );
        }

        if (!data.profile_complete) {
          router.replace('/doctor/onboarding?next=%2Fdoctor%2Fprofile');
          return;
        }

        setDoctor(data);
        setSpecializationOptions(data.available_specializations);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading your doctor profile.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDoctorProfilePage();

    return () => {
      active = false;
    };
  }, [router]);

  const profileValue = useMemo(
    () => mapProfileToFormValue(doctor?.profile ?? null, doctor?.user.full_name ?? ''),
    [doctor]
  );

  const directoryVisibilityMessage = useMemo(
    () => (doctor?.profile ? getDirectoryVisibilityMessage(doctor.profile) : null),
    [doctor]
  );

  const verificationStatusLabel = doctor?.profile
    ? formatVerificationStatus(doctor.profile.verification_status)
    : '';
  const verificationStatusClassName = doctor?.profile
    ? getVerificationStatusClassName(doctor.profile.verification_status)
    : '';

  const settingsSummary = useMemo(() => {
    if (!doctor?.profile) {
      return [];
    }

    const primarySpecialization =
      doctor.profile.specializations.find((entry) => entry.is_primary)?.name ??
      doctor.profile.specializations[0]?.name ??
      'Specialization not set';
    const consultationModes = sanitizeDoctorProfileConsultationModes(
      doctor.profile.consultation_modes
    )
      .map((entry) => toTitleCaseLabel(entry))
      .join(', ');

    return [
      primarySpecialization,
      consultationModes || 'Consultation modes not set',
      doctor.profile.fee_amount ? `Fee ₹${doctor.profile.fee_amount}` : 'Fee not set',
      doctor.profile.is_accepting_patients ? 'Visible to patients' : 'Hidden from patients',
    ];
  }, [doctor]);

  const practiceStatusSummary = useMemo(() => {
    if (!doctor?.profile) {
      return '';
    }

    const directorySummary = directoryVisibilityMessage
      ? `Directory needs attention: ${directoryVisibilityMessage}`
      : 'Directory is live for patients';
    const bookingSummary = doctor.profile.is_accepting_patients
      ? 'new consultations are open'
      : 'new consultations are paused';

    return `${directorySummary}, ${bookingSummary}, and verification is ${verificationStatusLabel.toLowerCase()}.`;
  }, [
    directoryVisibilityMessage,
    doctor?.profile,
    verificationStatusLabel,
  ]);

  async function handleProfileSubmit(value: DoctorProfileFormValue) {
    setSaving(true);
    setError(null);
    setInfo(null);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        router.replace('/auth?type=doctor&next=%2Fdoctor%2Fprofile');
        return;
      }

      const response = await fetch('/api/doctor/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          full_name: value.fullName.trim(),
          photo_path: value.photoPath,
          license_number: value.licenseNumber.trim(),
          years_experience: Number(value.yearsExperience),
          bio: value.bio.trim(),
          languages: value.languages
            .split(',')
            .map((entry) => entry.trim())
            .filter(Boolean),
          specialization_ids: value.specializationIds,
          primary_specialization_id: value.primarySpecializationId,
          consultation_modes: sanitizeDoctorProfileConsultationModes(value.consultationModes),
          fee_amount: value.feeAmount.trim() ? Number(value.feeAmount) : null,
          fee_currency: 'INR',
          is_accepting_patients: value.isAcceptingPatients,
        }),
      });

      const data = (await response.json()) as DoctorOnboardingResponse;

      if (!response.ok || 'error' in data) {
        throw new Error('error' in data ? data.error : 'Failed to save your doctor profile.');
      }

      setDoctor((current) =>
        current
          ? {
              ...current,
              user: {
                ...current.user,
                full_name: value.fullName.trim(),
              },
              profile: current.profile
                ? {
                    ...current.profile,
                    license_number: value.licenseNumber.trim(),
                    photo_path: value.photoPath,
                    photo_url: value.photoUrl,
                    years_experience: Number(value.yearsExperience),
                    bio: value.bio.trim(),
                    languages: value.languages
                      .split(',')
                      .map((entry) => entry.trim())
                      .filter(Boolean),
                    specializations: specializationOptions
                      .filter((entry) => value.specializationIds.includes(entry.id))
                      .map((entry) => ({
                        ...entry,
                        is_primary: value.primarySpecializationId === entry.id,
                      })),
                    consultation_modes: sanitizeDoctorProfileConsultationModes(
                      value.consultationModes
                    ),
                    fee_amount: value.feeAmount.trim() ? Number(value.feeAmount) : null,
                    fee_currency: 'INR',
                    is_accepting_patients: value.isAcceptingPatients,
                  }
                : null,
            }
          : current
      );

      setInfo('Your doctor profile and service listing were updated.');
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

  async function handlePhotoUpload(file: File) {
    setError(null);
    setInfo(null);

    const accessToken = await getClientAccessToken();

    if (!accessToken) {
      router.replace('/auth?type=doctor&next=%2Fdoctor%2Fprofile');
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
      throw new Error('error' in data ? data.error : 'Failed to upload the doctor photo.');
    }

    return {
      photoPath: data.photo_path,
      photoUrl: data.photo_url,
    };
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        {loading ? (
          <DoctorPortalLoadingState
            showHero
            metricCount={0}
            panelCount={2}
            title="Loading doctor profile"
            body="Pulling together your profile settings and listing details."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Doctor profile issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && info ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Profile updated</h2>
            <p className={styles.sectionBody}>{info}</p>
          </section>
        ) : null}

        {!loading && !error && doctor?.profile ? (
          <>
            <section className={`${styles.hero} ${styles.dashboardHero}`}>
              <div className={styles.heroCopy}>
                <p className={styles.eyebrow}>Profile settings</p>
                <div className={styles.heroHeader}>
                  <div className={styles.heroTitleBlock}>
                    <h1 className={`${styles.title} ${styles.dashboardTitle}`}>
                      {formatDoctorDisplayName(doctor.user.full_name, 'Doctor profile')}
                    </h1>
                    {doctor.user.email ? (
                      <p className={styles.profileEmail}>{doctor.user.email}</p>
                    ) : null}
                    <p className={`${styles.body} ${styles.dashboardBody}`}>
                      Manage your directory listing, consultation details, fees, visibility,
                      and practice information from one place.
                    </p>
                    <p className={styles.dashboardPulse}>{practiceStatusSummary}</p>
                  </div>
                  <span
                    className={`${styles.heroStatusBadge} ${verificationStatusClassName}`.trim()}
                  >
                    <span className={styles.statusBadgeIcon}>
                      {renderVerificationStatusIcon(doctor.profile.verification_status)}
                    </span>
                    <span>{verificationStatusLabel}</span>
                  </span>
                </div>
              </div>
            </section>

            <section className={`${styles.panel} ${styles.settingsPanel}`}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Doctor profile</p>
                  <h2 className={styles.sectionTitle}>Edit profile and listing settings</h2>
                  <p className={styles.sectionBody}>
                    Update your public listing, fee, consultation modes, and availability status.
                  </p>
                </div>
              </div>

              <div className={styles.settingsSummaryRow}>
                {settingsSummary.map((entry) => (
                  <span key={entry} className={styles.settingsSummaryChip}>
                    {entry}
                  </span>
                ))}
              </div>

              <div className={styles.settingsEditorWrap}>
                <DoctorProfileEditor
                  initialValue={profileValue}
                  specializationOptions={specializationOptions}
                  submitLabel="Save changes"
                  pending={saving}
                  variant="compact"
                  onPhotoUpload={handlePhotoUpload}
                  onSubmit={handleProfileSubmit}
                />
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
