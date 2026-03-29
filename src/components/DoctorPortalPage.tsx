'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import DoctorProfileEditor, {
  createEmptyDoctorProfileFormValue,
  type DoctorProfileFormValue,
} from '@/src/components/DoctorProfileEditor';
import styles from '@/src/components/DoctorPortalPage.module.css';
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
    consultationModes: profile.consultation_modes as DoctorProfileFormValue['consultationModes'],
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
          consultation_modes: value.consultationModes,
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
                    consultation_modes: value.consultationModes,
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
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Doctor Portal</p>
            <h1 className={styles.title}>
              {doctor?.user.full_name?.trim()
                ? `Welcome, ${doctor.user.full_name.trim().split(' ')[0]}`
                : 'Manage your doctor profile'}
            </h1>
            <p className={styles.body}>
              Keep your service listing current so patients can understand your
              consultation style, pricing, and availability readiness.
            </p>
          </div>

        </section>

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
            <section className={styles.summaryGrid}>
              <article className={styles.summaryCard} id="verification-status">
                <p className={styles.summaryLabel}>Verification</p>
                <p
                  className={`${styles.summaryValue} ${verificationStatusClassName}`.trim()}
                >
                  {verificationStatusLabel}
                </p>
              </article>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Availability slots</p>
                <p className={styles.summaryValue}>{dashboard?.availability_count ?? 0}</p>
              </article>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Assigned patients</p>
                <p className={styles.summaryValue}>{dashboard?.assigned_patients_count ?? 0}</p>
              </article>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Pending consultations</p>
                <p className={styles.summaryValue}>
                  {dashboard?.pending_consultations_count ?? 0}
                </p>
              </article>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Upcoming consultations</p>
                <p className={styles.summaryValue}>
                  {dashboard?.upcoming_consultations_count ?? 0}
                </p>
              </article>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Accepting patients</p>
                <p className={styles.summaryValue}>
                  {doctor.profile.is_accepting_patients ? 'Yes' : 'No'}
                </p>
              </article>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Workflow</p>
                  <h2 className={styles.sectionTitle}>Doctor portal actions</h2>
                </div>
              </div>

              {directoryVisibilityMessage ? (
                <div className={styles.statusNotice}>
                  <div className={styles.statusNoticeHeader}>
                    <p className={styles.statusNoticeTitle}>Patient portal visibility</p>
                    <span
                      className={`${styles.statusBadge} ${verificationStatusClassName}`.trim()}
                    >
                      {verificationStatusLabel}
                    </span>
                  </div>
                  <p className={styles.statusNoticeBody}>{directoryVisibilityMessage}</p>
                </div>
              ) : (
                <div className={styles.statusNoticeSuccess}>
                  <div className={styles.statusNoticeHeader}>
                    <p className={styles.statusNoticeTitle}>Patient portal visibility</p>
                    <span
                      className={`${styles.statusBadge} ${verificationStatusClassName}`.trim()}
                    >
                      {verificationStatusLabel}
                    </span>
                  </div>
                  <p className={styles.statusNoticeBody}>
                    Your profile is visible to patients in the doctor directory.
                  </p>
                </div>
              )}

              <div className={styles.inlineActions}>
                <Link className={styles.inlineLink} href="/doctor/availability">
                  Manage availability
                </Link>
                <Link className={styles.inlineLink} href="/doctor/patients">
                  View assigned patients
                </Link>
                {isAdmin ? (
                  <Link className={styles.inlineLinkMuted} href="/admin/doctors">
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
