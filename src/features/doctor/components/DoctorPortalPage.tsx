'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import DoctorProfileEditor, {
  createEmptyDoctorProfileFormValue,
  type DoctorProfileFormValue,
} from '@/src/features/doctor/components/DoctorProfileEditor';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import { sanitizeDoctorProfileConsultationModes } from '@/src/features/doctor/lib/doctorConsultationModes';
import { supabase } from '@/lib/supabase';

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

function mapProfileToFormValue(profile: Extract<DoctorMeResponse, { authenticated: true }>['profile'], fullName: string): DoctorProfileFormValue {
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
    consultationModes: sanitizeDoctorProfileConsultationModes(
      profile.consultation_modes
    ),
    feeAmount: profile.fee_amount ? String(profile.fee_amount) : '',
    isAcceptingPatients: profile.is_accepting_patients,
  };
}

function getDirectoryVisibilityMessage(profile: NonNullable<Extract<DoctorMeResponse, { authenticated: true }>['profile']>): string | null {
  if (!profile.is_accepting_patients) {
    return 'Your profile is currently hidden from patients because accepting new patients is turned off.';
  }

  if (profile.verification_status === 'pending') {
    return 'Your profile is pending verification and is not yet visible in the patient portal.';
  }

  if (profile.verification_status === 'rejected') {
    return 'Your profile is not visible in the patient portal because verification was rejected. Please update your details and request another review.';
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

export default function DoctorPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [doctor, setDoctor] = useState<Extract<DoctorMeResponse, { authenticated: true }> | null>(null);
  const [specializationOptions, setSpecializationOptions] = useState<
    Extract<DoctorMeResponse, { authenticated: true }>['available_specializations']
  >([]);
  const [dashboard, setDashboard] = useState<{
    availability_count: number;
    assigned_patients_count: number;
    upcoming_consultations_count: number;
    pending_consultations_count: number;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDoctorPortal() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace('/auth?type=doctor&next=%2Fdoctor');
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
          throw new Error(
            !response.ok && 'error' in data ? data.error : 'Failed to load doctor portal.'
          );
        }

        if (!data.profile_complete) {
          router.replace('/auth?type=doctor&next=%2Fdoctor');
          return;
        }

        setDoctor(data);
        setSpecializationOptions(data.available_specializations);

        const [dashboardResponse, adminResponse] = await Promise.all([
          fetch('/api/doctor/dashboard', {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }),
          fetch('/api/admin/me', {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }),
        ]);

        const dashboardData = (await dashboardResponse.json()) as
          | {
              availability_count: number;
              assigned_patients_count: number;
              upcoming_consultations_count: number;
              pending_consultations_count: number;
            }
          | { error: string };
        const adminData = (await adminResponse.json()) as
          | {
              authenticated: true;
              user: {
                id: string;
                email: string | null;
              };
            }
          | {
              authenticated: false;
              error: string;
            };

        if (!dashboardResponse.ok || 'error' in dashboardData) {
          throw new Error(
            'error' in dashboardData
              ? dashboardData.error
              : 'Failed to load doctor dashboard.'
          );
        }

        setDashboard(dashboardData);
        setIsAdmin(adminResponse.ok && adminData.authenticated === true);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the doctor portal.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDoctorPortal();

    return () => {
      active = false;
    };
  }, [router]);

  const profileValue = useMemo(
    () =>
      mapProfileToFormValue(
        doctor?.profile ?? null,
        doctor?.user.full_name ?? ''
      ),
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

  async function handleProfileSubmit(value: DoctorProfileFormValue) {
    setSaving(true);
    setError(null);
    setInfo(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.replace('/auth?type=doctor&next=%2Fdoctor');
        return;
      }

      const response = await fetch('/api/doctor/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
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
          consultation_modes: sanitizeDoctorProfileConsultationModes(
            value.consultationModes
          ),
          fee_amount: value.feeAmount.trim() ? Number(value.feeAmount) : null,
          fee_currency: 'INR',
          is_accepting_patients: value.isAcceptingPatients,
        }),
      });

      const data = (await response.json()) as DoctorOnboardingResponse;

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to save your doctor profile.'
        );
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

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      router.replace('/auth?type=doctor&next=%2Fdoctor');
      throw new Error('Please sign in again to upload your photo.');
    }

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/doctor/photo', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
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

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading doctor dashboard</h2>
            <p className={styles.sectionBody}>
              Pulling together your profile, verification state, and services.
            </p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Doctor portal issue</h2>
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
                <p className={styles.eyebrow}>Doctor Portal</p>
                <div className={styles.heroHeader}>
                  <div className={styles.heroTitleBlock}>
                    <h1 className={`${styles.title} ${styles.dashboardTitle}`}>
                      {doctor.user.full_name?.trim()
                        ? `Welcome, ${doctor.user.full_name.trim().split(' ')[0]}`
                        : 'Manage your doctor profile'}
                    </h1>
                    <p className={`${styles.body} ${styles.dashboardBody}`}>
                      Track verification, patient visibility, and operational readiness in one
                      place.
                    </p>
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

            <section className={`${styles.summaryGrid} ${styles.dashboardSummaryGrid}`}>
              <article className={`${styles.summaryCard} ${styles.metricCard}`}>
                <p className={styles.summaryLabel}>Availability slots</p>
                <p className={`${styles.summaryValue} ${styles.metricValue}`}>
                  {dashboard?.availability_count ?? 0}
                </p>
              </article>
              <article className={`${styles.summaryCard} ${styles.metricCard}`}>
                <p className={styles.summaryLabel}>Assigned patients</p>
                <p className={`${styles.summaryValue} ${styles.metricValue}`}>
                  {dashboard?.assigned_patients_count ?? 0}
                </p>
              </article>
              <article className={`${styles.summaryCard} ${styles.metricCard}`}>
                <p className={styles.summaryLabel}>Pending consultations</p>
                <p className={`${styles.summaryValue} ${styles.metricValue}`}>
                  {dashboard?.pending_consultations_count ?? 0}
                </p>
              </article>
              <article className={`${styles.summaryCard} ${styles.metricCard}`}>
                <p className={styles.summaryLabel}>Upcoming consultations</p>
                <p className={`${styles.summaryValue} ${styles.metricValue}`}>
                  {dashboard?.upcoming_consultations_count ?? 0}
                </p>
              </article>
              <article className={`${styles.summaryCard} ${styles.metricCard}`}>
                <p className={styles.summaryLabel}>Accepting patients</p>
                <p className={`${styles.summaryValue} ${styles.metricValue}`}>
                  {doctor.profile.is_accepting_patients ? 'Yes' : 'No'}
                </p>
              </article>
            </section>

            <section className={`${styles.panel} ${styles.dashboardWorkflowPanel}`}>
              <div className={`${styles.panelHeader} ${styles.dashboardPanelHeader}`}>
                <div>
                  <p className={styles.kicker}>At a glance</p>
                  <h2 className={styles.sectionTitle}>Visibility and next steps</h2>
                </div>
              </div>

              {directoryVisibilityMessage ? (
                <div className={`${styles.statusNotice} ${styles.dashboardStatusNotice}`}>
                  <div className={styles.statusNoticeHeader}>
                    <p className={styles.statusNoticeTitle}>Patient portal visibility</p>
                    <span className={styles.statusNoticeMeta}>Action needed</span>
                  </div>
                  <p className={styles.statusNoticeBody}>{directoryVisibilityMessage}</p>
                </div>
              ) : (
                <div
                  className={`${styles.statusNoticeSuccess} ${styles.dashboardStatusNotice}`}
                >
                  <div className={styles.statusNoticeHeader}>
                    <p className={styles.statusNoticeTitle}>Patient portal visibility</p>
                    <span className={styles.statusNoticeMeta}>Live</span>
                  </div>
                  <p className={styles.statusNoticeBody}>
                    Your profile is visible to patients in the doctor directory.
                  </p>
                </div>
              )}

              <div className={styles.dashboardActions}>
                <Link className={`${styles.inlineLink} ${styles.compactAction}`} href="/doctor/availability">
                  Manage availability
                </Link>
                <Link className={`${styles.inlineLink} ${styles.compactAction}`} href="/doctor/patients">
                  View assigned patients
                </Link>
                {isAdmin ? (
                  <Link
                    className={`${styles.inlineLinkMuted} ${styles.compactAction}`}
                    href="/admin/doctors"
                  >
                    Admin review
                  </Link>
                ) : null}
              </div>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Services</p>
                  <h2 className={styles.sectionTitle}>Manage listing</h2>
                </div>
              </div>

              <DoctorProfileEditor
                initialValue={profileValue}
                specializationOptions={specializationOptions}
                submitLabel="Save changes"
                pending={saving}
                variant="compact"
                onPhotoUpload={handlePhotoUpload}
                onSubmit={handleProfileSubmit}
              />
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
