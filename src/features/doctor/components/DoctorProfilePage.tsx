"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import DoctorProfileEditor, {
  createEmptyDoctorProfileFormValue,
  type DoctorProfileFormValue,
} from "@/src/features/doctor/components/DoctorProfileEditor";
import { DoctorPortalLoadingState } from "@/src/features/doctor/components/DoctorPortalStates";
import styles from "@/src/features/doctor/components/DoctorPortalPage.module.css";
import { sanitizeDoctorProfileConsultationModes } from "@/src/features/doctor/lib/doctorConsultationModes";
import {
  getClientAccessToken,
  getClientSession,
} from "@/src/shared/lib/clientSession";
import { formatDoctorDisplayName } from "@/src/shared/lib/doctorName";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";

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
  profile: Extract<DoctorMeResponse, { authenticated: true }>["profile"],
  fullName: string,
): DoctorProfileFormValue {
  if (!profile) {
    return createEmptyDoctorProfileFormValue(fullName);
  }

  const primarySpecialization =
    profile.specializations.find((entry) => entry.is_primary) ??
    profile.specializations[0];

  return {
    fullName,
    photoPath: profile.photo_path,
    photoUrl: profile.photo_url,
    licenseNumber: profile.license_number,
    yearsExperience: String(profile.years_experience ?? ""),
    bio: profile.bio,
    languages: profile.languages.join(", "),
    specializationIds: profile.specializations.map((entry) => entry.id),
    primarySpecializationId: primarySpecialization?.id ?? null,
    consultationModes: sanitizeDoctorProfileConsultationModes(
      profile.consultation_modes,
    ),
    feeAmount: profile.fee_amount ? String(profile.fee_amount) : "",
    isAcceptingPatients: profile.is_accepting_patients,
  };
}

function formatVerificationStatus(status: string): string {
  switch (status) {
    case "pending":
      return "Under review";
    case "verified":
      return "Approved";
    case "rejected":
      return "Needs changes";
    default:
      return status.replace(/_/g, " ");
  }
}

function getVerificationStatusClassName(status: string): string {
  switch (status) {
    case "pending":
      return styles.statusPending;
    case "verified":
      return styles.statusApproved;
    case "rejected":
      return styles.statusNeedsChanges;
    default:
      return "";
  }
}

function renderVerificationStatusIcon(status: string): ReactNode {
  switch (status) {
    case "verified":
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
    case "pending":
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
    case "rejected":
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

function renderProfileCardTitleIcon(label: string): ReactNode {
  switch (label) {
    case "Primary specialization":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M10 3.2v13.6M3.2 10h13.6" />
          <path d="M5.8 5.8h8.4v8.4H5.8z" />
        </svg>
      );
    case "Years of experience":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M6.2 16V6.8a3.8 3.8 0 0 1 7.6 0V16" />
          <path d="M4.5 16h11M7.7 10h4.6M7.7 13h4.6" />
        </svg>
      );
    case "License number":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M5.2 3.5h6.6l3 3V16a1.2 1.2 0 0 1-1.2 1.2H5.2A1.2 1.2 0 0 1 4 16V4.7a1.2 1.2 0 0 1 1.2-1.2Z" />
          <path d="M11.8 3.5v3h3M6.7 10h6.6M6.7 13h4.8" />
        </svg>
      );
    case "Languages":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M3.8 5.2h7.4M7.5 3.7v1.5M6.1 5.2c.7 2.5 2.3 4.4 5 5.6" />
          <path d="M10.5 5.2c-.7 2.5-2.4 4.5-5.2 5.7M10.2 16.2l3.1-7.4 3.1 7.4M11.4 13.8h3.8" />
        </svg>
      );
    case "Consultation modes":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M4.6 5.1h7.8a2 2 0 0 1 2 2v4.1a2 2 0 0 1-2 2H8.7l-3.3 2.2v-2.2h-.8a2 2 0 0 1-2-2V7.1a2 2 0 0 1 2-2Z" />
          <path d="m14.4 8 3-1.7v7.6l-3-1.7" />
        </svg>
      );
    case "Consultation fee":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M5.2 5.5h8.9M5.2 8.2h8.9M8.2 5.5c4.1 0 4.1 6.2 0 6.2h-3l6.2 4.8" />
        </svg>
      );
    case "Directory visibility":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M2.8 10s2.6-4.4 7.2-4.4 7.2 4.4 7.2 4.4-2.6 4.4-7.2 4.4S2.8 10 2.8 10Z" />
          <circle cx="10" cy="10" r="2.2" />
        </svg>
      );
    case "Verification":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M10 3.1 15.8 5v4.3c0 3.5-2.2 6.5-5.8 7.6-3.6-1.1-5.8-4.1-5.8-7.6V5L10 3.1Z" />
          <path d="m7.3 10.1 1.8 1.8 3.7-4" />
        </svg>
      );
    case "Bio and services summary":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M5 4.2h10a1.2 1.2 0 0 1 1.2 1.2v9.2a1.2 1.2 0 0 1-1.2 1.2H5a1.2 1.2 0 0 1-1.2-1.2V5.4A1.2 1.2 0 0 1 5 4.2Z" />
          <path d="M6.8 7.4h6.4M6.8 10h6.4M6.8 12.6h4.1" />
        </svg>
      );
    case "Specializations":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M10 3.2 12 7l4.2.6-3.1 3 .8 4.2L10 12.8l-3.8 2 .7-4.2-3.1-3L8 7l2-3.8Z" />
        </svg>
      );
    default:
      return null;
  }
}

function toTitleCaseLabel(value: string): string {
  return value
    .split("_")
    .map((entry) => entry.charAt(0).toUpperCase() + entry.slice(1))
    .join(" ");
}

export default function DoctorProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<Extract<
    DoctorMeResponse,
    { authenticated: true }
  > | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [specializationOptions, setSpecializationOptions] = useState<
    Extract<
      DoctorMeResponse,
      { authenticated: true }
    >["available_specializations"]
  >([]);

  useEffect(() => {
    let active = true;

    async function loadDoctorProfilePage() {
      setLoading(true);
      setError(null);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          router.replace("/auth?type=doctor&next=%2Fdoctor%2Fprofile");
          return;
        }

        const accessToken = session.access_token;
        const response = await fetch("/api/doctor/me", {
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
            !response.ok && "error" in data
              ? data.error
              : "Failed to load doctor profile.",
          );
        }

        if (!data.profile_complete) {
          router.replace("/doctor/onboarding?next=%2Fdoctor%2Fprofile");
          return;
        }

        setDoctor(data);
        setEditingProfile(false);
        setSpecializationOptions(data.available_specializations);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading your doctor profile.",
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
    () =>
      mapProfileToFormValue(
        doctor?.profile ?? null,
        doctor?.user.full_name ?? "",
      ),
    [doctor],
  );

  const verificationStatusLabel = doctor?.profile
    ? formatVerificationStatus(doctor.profile.verification_status)
    : "";
  const verificationStatusClassName = doctor?.profile
    ? getVerificationStatusClassName(doctor.profile.verification_status)
    : "";
  const isDoctorVerified = doctor?.profile?.verification_status === "verified";
  const doctorDisplayName = formatDoctorDisplayName(
    doctor?.user.full_name,
    "Doctor profile",
  );

  const settingsSummary = useMemo(() => {
    if (!doctor?.profile) {
      return [];
    }

    const primarySpecialization =
      doctor.profile.specializations.find((entry) => entry.is_primary)?.name ??
      doctor.profile.specializations[0]?.name ??
      "Specialization not set";
    const consultationModes = sanitizeDoctorProfileConsultationModes(
      doctor.profile.consultation_modes,
    )
      .map((entry) => toTitleCaseLabel(entry))
      .join(", ");

    return [
      primarySpecialization,
      consultationModes || "Consultation modes not set",
      doctor.profile.fee_amount
        ? `Fee ₹${doctor.profile.fee_amount}`
        : "Fee not set",
      doctor.profile.is_accepting_patients
        ? "Visible to patients"
        : "Hidden from patients",
    ];
  }, [doctor]);

  const savedProfileDetails = useMemo(() => {
    if (!doctor?.profile) {
      return [];
    }

    const primarySpecialization =
      doctor.profile.specializations.find((entry) => entry.is_primary)?.name ??
      doctor.profile.specializations[0]?.name ??
      "Specialization not set";
    const languages =
      doctor.profile.languages
        .map((entry) => entry.trim())
        .filter(Boolean)
        .join(", ") || "Languages not set";
    const consultationModes =
      sanitizeDoctorProfileConsultationModes(doctor.profile.consultation_modes)
        .map((entry) => toTitleCaseLabel(entry))
        .join(", ") || "Consultation modes not set";

    return [
      {
        label: "Primary specialization",
        value: primarySpecialization,
      },
      {
        label: "Years of experience",
        value: `${doctor.profile.years_experience ?? 0} year${
          doctor.profile.years_experience === 1 ? "" : "s"
        }`,
      },
      {
        label: "License number",
        value: doctor.profile.license_number || "License not set",
      },
      {
        label: "Languages",
        value: languages,
      },
      {
        label: "Consultation modes",
        value: consultationModes,
      },
      {
        label: "Consultation fee",
        value: doctor.profile.fee_amount
          ? `₹${doctor.profile.fee_amount}`
          : "Fee not set",
      },
      {
        label: "Directory visibility",
        value: doctor.profile.is_accepting_patients
          ? "Accepting new patients"
          : "Not accepting new patients",
      },
      {
        label: "Verification",
        value: verificationStatusLabel || "Verification not set",
      },
    ];
  }, [doctor?.profile, verificationStatusLabel]);

  const specializationNames = useMemo(() => {
    if (!doctor?.profile) {
      return [];
    }

    return doctor.profile.specializations.map((entry) => entry.name);
  }, [doctor?.profile]);

  useEffect(() => {
    if (!info) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setInfo(null), 5000);

    return () => window.clearTimeout(timeoutId);
  }, [info]);

  async function handleProfileSubmit(value: DoctorProfileFormValue) {
    setSaving(true);
    setError(null);
    setInfo(null);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        router.replace("/auth?type=doctor&next=%2Fdoctor%2Fprofile");
        return;
      }

      const response = await fetch("/api/doctor/onboarding", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          full_name: value.fullName.trim(),
          photo_path: value.photoPath,
          license_number: value.licenseNumber.trim(),
          years_experience: Number(value.yearsExperience),
          bio: value.bio.trim(),
          languages: value.languages
            .split(",")
            .map((entry) => entry.trim())
            .filter(Boolean),
          specialization_ids: value.specializationIds,
          primary_specialization_id: value.primarySpecializationId,
          consultation_modes: sanitizeDoctorProfileConsultationModes(
            value.consultationModes,
          ),
          fee_amount: value.feeAmount.trim() ? Number(value.feeAmount) : null,
          fee_currency: "INR",
          is_accepting_patients: value.isAcceptingPatients,
        }),
      });

      const data = (await response.json()) as DoctorOnboardingResponse;

      if (!response.ok || "error" in data) {
        throw new Error(
          "error" in data ? data.error : "Failed to save your doctor profile.",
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
                      .split(",")
                      .map((entry) => entry.trim())
                      .filter(Boolean),
                    specializations: specializationOptions
                      .filter((entry) =>
                        value.specializationIds.includes(entry.id),
                      )
                      .map((entry) => ({
                        ...entry,
                        is_primary: value.primarySpecializationId === entry.id,
                      })),
                    consultation_modes: sanitizeDoctorProfileConsultationModes(
                      value.consultationModes,
                    ),
                    fee_amount: value.feeAmount.trim()
                      ? Number(value.feeAmount)
                      : null,
                    fee_currency: "INR",
                    is_accepting_patients: value.isAcceptingPatients,
                  }
                : null,
            }
          : current,
      );

      setEditingProfile(false);
      setInfo("Your doctor profile and service listing were updated.");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while saving your profile.",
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
      router.replace("/auth?type=doctor&next=%2Fdoctor%2Fprofile");
      throw new Error("Please sign in again to upload your photo.");
    }

    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch("/api/doctor/photo", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    const data = (await response.json()) as DoctorPhotoUploadResponse;

    if (!response.ok || "error" in data) {
      throw new Error(
        "error" in data ? data.error : "Failed to upload the doctor photo.",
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
          <div className={styles.toastViewport}>
            <section
              className={`${styles.toast} ${styles.successToast}`}
              role="status"
              aria-live="polite"
            >
              <span className={styles.toastIcon} aria-hidden="true">
                <svg viewBox="0 0 20 20" focusable="false">
                  <path d="M5 10.4 8.3 13.5 15.2 6.5" />
                </svg>
              </span>
              <div className={styles.toastCopy}>
                <h2 className={styles.toastTitle}>Profile saved</h2>
                <p className={styles.toastBody}>{info}</p>
              </div>
              <button
                type="button"
                className={styles.toastDismiss}
                onClick={() => setInfo(null)}
                aria-label="Dismiss profile saved notification"
              >
                <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                  <path d="m5 5 10 10M15 5 5 15" />
                </svg>
              </button>
            </section>
          </div>
        ) : null}

        {!loading && !error && doctor?.profile ? (
          <>
            <section className={`${styles.panel} ${styles.settingsPanel}`}>
              {editingProfile ? (
                <>
                  <div className={styles.profileViewHeader}>
                    <div>
                      <p className={styles.kicker}>Your profile</p>
                      <h2 className={styles.sectionTitle}>
                        Edit profile and listing settings
                      </h2>
                      <p className={styles.sectionBody}>
                        Update your public listing, fee, consultation modes, and
                        availability status.
                      </p>
                    </div>
                    <button
                      type="button"
                      className={styles.profileEditButton}
                      onClick={() => setEditingProfile(false)}
                      disabled={saving}
                    >
                      Cancel
                    </button>
                  </div>

                  <div className={styles.settingsEditorWrap}>
                    <DoctorProfileEditor
                      initialValue={profileValue}
                      specializationOptions={specializationOptions}
                      submitLabel="Save changes"
                      pending={saving}
                      variant="compact"
                      isVerifiedDoctor={isDoctorVerified}
                      onPhotoUpload={handlePhotoUpload}
                      onSubmit={handleProfileSubmit}
                    />
                  </div>
                </>
              ) : (
                <article className={styles.profileViewCard}>
                  <div className={styles.profileViewHeader}>
                    <div>
                      <p className={styles.kicker}>Doctor profile</p>
                      <p className={styles.sectionBody}>
                        Manage your directory listing, consultation details,
                        fees, visibility, and practice information from one
                        place.
                      </p>
                      <p className={styles.sectionBody}>
                        These details are used for your public listing and
                        doctor workspace.
                      </p>
                    </div>
                    <button
                      type="button"
                      className={styles.profileEditButton}
                      onClick={() => setEditingProfile(true)}
                    >
                      <svg
                        viewBox="0 0 20 20"
                        focusable="false"
                        aria-hidden="true"
                      >
                        <path d="M4 14.8V17h2.2L15.1 8.1l-2.2-2.2L4 14.8Z" />
                        <path d="m11.8 7 2.2 2.2" />
                      </svg>
                      <span>Edit profile</span>
                    </button>
                  </div>

                  <div className={styles.profileViewIdentity}>
                    <div className={styles.profileViewPhotoFrame}>
                      <ProfilePhoto
                        src={doctor.profile.photo_url}
                        alt={`${doctorDisplayName} profile photo`}
                        size="lg"
                        className={styles.profileViewPhoto}
                      />
                      {isDoctorVerified && doctor.profile.photo_url ? (
                        <span
                          className={styles.profileVerifiedPhotoBadge}
                          aria-label="Verified doctor"
                        >
                          <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                            <path d="M5.2 10.4 8.5 13.6 15.1 6.8" />
                          </svg>
                        </span>
                      ) : null}
                    </div>
                    <div className={styles.profileViewIdentityCopy}>
                      <div className={styles.profileViewNameRow}>
                        <h3 className={styles.profileViewName}>
                          {doctorDisplayName}
                        </h3>
                        <span
                          className={`${styles.profileViewStatusBadge} ${verificationStatusClassName}`.trim()}
                        >
                          <span className={styles.statusBadgeIcon}>
                            {renderVerificationStatusIcon(
                              doctor.profile.verification_status,
                            )}
                          </span>
                          <span>{verificationStatusLabel}</span>
                        </span>
                      </div>
                      {doctor.user.email ? (
                        <p className={styles.profileViewEmail}>
                          <span
                            className={styles.profileEmailIcon}
                            aria-hidden="true"
                          >
                            <svg viewBox="0 0 18 18" focusable="false">
                              <rect
                                x="2.25"
                                y="4.25"
                                width="13.5"
                                height="9.5"
                                rx="2.2"
                              />
                              <path d="M3.75 5.75 9 9.75l5.25-4" />
                            </svg>
                          </span>
                          <span>{doctor.user.email}</span>
                        </p>
                      ) : null}
                      <div className={styles.settingsSummaryRow}>
                        {settingsSummary.map((entry) => (
                          <span
                            key={entry}
                            className={styles.settingsSummaryChip}
                          >
                            {entry}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className={styles.profileViewDetailGrid}>
                    {savedProfileDetails.map((entry) => (
                      <div
                        key={entry.label}
                        className={styles.profileViewDetail}
                      >
                        <p className={styles.profileDetailTitle}>
                          <span
                            className={styles.profileDetailIcon}
                            aria-hidden="true"
                          >
                            {renderProfileCardTitleIcon(entry.label)}
                          </span>
                          <span>{entry.label}</span>
                        </p>
                        <p className={styles.detailValue}>{entry.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className={styles.profileViewBioBlock}>
                    <p className={styles.profileDetailTitle}>
                      <span
                        className={styles.profileDetailIcon}
                        aria-hidden="true"
                      >
                        {renderProfileCardTitleIcon("Bio and services summary")}
                      </span>
                      <span>Bio and services summary</span>
                    </p>
                    <p className={styles.profileViewBio}>
                      {doctor.profile.bio ||
                        "Bio and services summary not set."}
                    </p>
                  </div>

                  <div className={styles.profileViewBioBlock}>
                    <p className={styles.profileDetailTitle}>
                      <span
                        className={styles.profileDetailIcon}
                        aria-hidden="true"
                      >
                        {renderProfileCardTitleIcon("Specializations")}
                      </span>
                      <span>Specializations</span>
                    </p>
                    <div className={styles.settingsSummaryRow}>
                      {specializationNames.length > 0 ? (
                        specializationNames.map((entry) => (
                          <span
                            key={entry}
                            className={styles.settingsSummaryChip}
                          >
                            {entry}
                          </span>
                        ))
                      ) : (
                        <span className={styles.settingsSummaryChip}>
                          Specialization not set
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
