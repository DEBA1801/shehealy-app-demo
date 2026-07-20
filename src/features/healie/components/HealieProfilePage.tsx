"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import styles from "@/src/features/healie/components/HealieProfilePage.module.css";
import EivaPlanManagementCard from "@/src/features/healie/components/EivaPlanManagementCard";
import { buildAuthHref } from "@/src/shared/lib/authRouting";
import {
  clientAuthedFetchJson,
  getClientAccessToken,
} from "@/src/shared/lib/clientSession";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";
import PhotoInitialsAvatar from "@/src/shared/components/PhotoInitialsAvatar";
import {
  HEALIE_CONSULTATION_GENDER_OPTIONS,
  computeAgeFromDateOfBirth,
  formatHealieGenderLabel,
  type HealieConsultationGender,
} from "@/src/features/healie/lib/healieProfile";
import type { InitialHealieMeData } from "@/src/features/healie/lib/healiePortalInitialState";
import { hasInitialHealieMeData } from "@/src/features/healie/lib/healiePortalInitialState";

type HealieMeResponse =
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
        photo_path: string | null;
        photo_url: string | null;
      } | null;
      consultation_profile: {
        date_of_birth: string | null;
        gender: HealieConsultationGender | null;
        gender_self_describe: string | null;
        phone_number: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

type HealieProfileResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

type HealiePhotoUploadResponse =
  | {
      success: true;
      photo_path: string;
      photo_url: string;
    }
  | {
      error: string;
    };

type HealieProfilePageProps = {
  nextPath?: string;
  initialHealieMe?: InitialHealieMeData | null;
};

type HealieProfileFormState = {
  userId: string;
  email: string;
  fullName: string;
  photoPath: string | null;
  photoUrl: string | null;
  dateOfBirth: string;
  gender: HealieConsultationGender | "";
  genderSelfDescribe: string;
  phoneNumber: string;
};

const USER_ID_COPY_SUCCESS_VISIBLE_MS = 2000;

function normalizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "/healie";
  }

  if (
    nextPath === "/healie" ||
    nextPath.startsWith("/healie/") ||
    nextPath === "/chat" ||
    nextPath.startsWith("/chat?") ||
    nextPath === "/eiva-session" ||
    nextPath.startsWith("/eiva-session?")
  ) {
    return nextPath;
  }

  return "/healie";
}

function getHealieInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return initials || "PT";
}

function formatDateOfBirth(value: string): string {
  if (!value) {
    return "Date of birth not set";
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    return "Date of birth not set";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function renderProfileCardTitleIcon(label: string): ReactNode {
  switch (label) {
    case "Full name":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <circle cx="10" cy="6.8" r="3.2" />
          <path d="M4.2 16.2c.8-3.2 3-4.8 5.8-4.8s5 1.6 5.8 4.8" />
        </svg>
      );
    case "Date of birth":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <rect x="3.8" y="4.8" width="12.4" height="11.2" rx="2" />
          <path d="M6.8 3.5v3M13.2 3.5v3M4.2 8.2h11.6" />
        </svg>
      );
    case "Age":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M10 3.6v4.1" />
          <path d="M6.6 8.8h6.8v7.4H6.6z" />
          <path d="M5 16.2h10M7.4 12h5.2" />
        </svg>
      );
    case "Gender":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <circle cx="8.2" cy="8.2" r="3.2" />
          <path d="M10.6 5.8 15 1.8M12.3 1.8H15v2.7M8.2 11.4v5M5.7 14h5" />
        </svg>
      );
    case "Phone number":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M6.1 3.4h2.4l1.2 3-1.8 1.3a8.5 8.5 0 0 0 4.4 4.4l1.3-1.8 3 1.2v2.4c0 .9-.7 1.6-1.6 1.6A10.5 10.5 0 0 1 4.5 5c0-.9.7-1.6 1.6-1.6Z" />
        </svg>
      );
    case "Email":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <rect x="3" y="5" width="14" height="10" rx="2" />
          <path d="M4.5 6.5 10 10.4l5.5-3.9" />
        </svg>
      );
    default:
      return null;
  }
}

function buildHealieProfileState(
  data:
    | Extract<HealieMeResponse, { authenticated: true }>
    | InitialHealieMeData,
): HealieProfileFormState {
  return {
    userId: data.user?.id ?? "",
    email: data.user?.email ?? "",
    fullName: data.user?.full_name ?? "",
    photoPath: data.profile?.photo_path ?? null,
    photoUrl: data.profile?.photo_url ?? null,
    dateOfBirth: data.consultation_profile?.date_of_birth ?? "",
    gender: data.consultation_profile?.gender ?? "",
    genderSelfDescribe: data.consultation_profile?.gender_self_describe ?? "",
    phoneNumber: data.consultation_profile?.phone_number ?? "",
  };
}

export default function HealieProfilePage({
  nextPath,
  initialHealieMe = null,
}: HealieProfilePageProps) {
  const router = useRouter();
  const userIdCopyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const resolvedNextPath = useMemo(
    () => normalizeNextPath(nextPath),
    [nextPath],
  );
  const isBookingRedirect = resolvedNextPath.startsWith("/healie/healers");
  const currentPath = useMemo(
    () =>
      nextPath
        ? `/healie/profile?next=${encodeURIComponent(nextPath)}`
        : "/healie/profile",
    [nextPath],
  );
  const initialProfileState = useMemo(
    () =>
      hasInitialHealieMeData(initialHealieMe)
        ? buildHealieProfileState(initialHealieMe)
        : null,
    [initialHealieMe],
  );

  const [loading, setLoading] = useState(!initialProfileState);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(
    initialProfileState &&
      (isBookingRedirect || !initialHealieMe?.consultation_profile_complete)
      ? "Add these consultation details once so healer booking can continue smoothly."
      : null,
  );
  const [editingProfile, setEditingProfile] = useState(
    Boolean(
      initialProfileState &&
      (isBookingRedirect || !initialHealieMe?.consultation_profile_complete),
    ),
  );
  const [savedProfile, setSavedProfile] =
    useState<HealieProfileFormState | null>(initialProfileState);
  const [userId, setUserId] = useState(initialProfileState?.userId ?? "");
  const [userIdCopied, setUserIdCopied] = useState(false);
  const [email, setEmail] = useState(initialProfileState?.email ?? "");
  const [fullName, setFullName] = useState(initialProfileState?.fullName ?? "");
  const [photoPath, setPhotoPath] = useState<string | null>(
    initialProfileState?.photoPath ?? null,
  );
  const [photoUrl, setPhotoUrl] = useState<string | null>(
    initialProfileState?.photoUrl ?? null,
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const [dateOfBirth, setDateOfBirth] = useState(
    initialProfileState?.dateOfBirth ?? "",
  );
  const [gender, setGender] = useState<HealieConsultationGender | "">(
    initialProfileState?.gender ?? "",
  );
  const [genderSelfDescribe, setGenderSelfDescribe] = useState(
    initialProfileState?.genderSelfDescribe ?? "",
  );
  const [phoneNumber, setPhoneNumber] = useState(
    initialProfileState?.phoneNumber ?? "",
  );

  function clearUserIdCopyTimeout() {
    if (userIdCopyTimeoutRef.current) {
      clearTimeout(userIdCopyTimeoutRef.current);
      userIdCopyTimeoutRef.current = null;
    }
  }

  useEffect(() => {
    if (initialProfileState && hasInitialHealieMeData(initialHealieMe)) {
      setUserId(initialProfileState.userId);
      setEmail(initialProfileState.email);
      setFullName(initialProfileState.fullName);
      setPhotoPath(initialProfileState.photoPath);
      setPhotoUrl(initialProfileState.photoUrl);
      setDateOfBirth(initialProfileState.dateOfBirth);
      setGender(initialProfileState.gender);
      setGenderSelfDescribe(initialProfileState.genderSelfDescribe);
      setPhoneNumber(initialProfileState.phoneNumber);
      setSavedProfile(initialProfileState);
      setEditingProfile(
        isBookingRedirect || !initialHealieMe.consultation_profile_complete,
      );
      setInfo(
        isBookingRedirect || !initialHealieMe.consultation_profile_complete
          ? "Add these consultation details once so healer booking can continue smoothly."
          : null,
      );
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;

    async function hydrateHealieProfile() {
      setLoading(true);
      setError(null);

      try {
        const data: Extract<HealieMeResponse, { authenticated: true }> =
          await clientAuthedFetchJson("/api/healie/me", {
            onMissingSession: () => {
              router.replace(
                buildAuthHref({ nextPath: currentPath, type: "healie" }),
              );
            },
            defaultErrorMessage: "Unable to load your Healie profile.",
          });

        if (!active) {
          return;
        }

        if (!data.profile_complete) {
          router.replace(
            `/healie/onboarding?next=${encodeURIComponent(resolvedNextPath)}`,
          );
          return;
        }

        const nextProfile = buildHealieProfileState(data);

        setUserId(nextProfile.userId);
        setFullName(nextProfile.fullName);
        setEmail(nextProfile.email);
        setPhotoPath(nextProfile.photoPath);
        setPhotoUrl(nextProfile.photoUrl);
        setDateOfBirth(nextProfile.dateOfBirth);
        setGender(nextProfile.gender);
        setGenderSelfDescribe(nextProfile.genderSelfDescribe);
        setPhoneNumber(nextProfile.phoneNumber);
        setSavedProfile(nextProfile);
        setEditingProfile(
          isBookingRedirect || !data.consultation_profile_complete,
        );
        setInfo(
          isBookingRedirect || !data.consultation_profile_complete
            ? "Add these consultation details once so healer booking can continue smoothly."
            : null,
        );
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading your profile.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void hydrateHealieProfile();

    return () => {
      active = false;
    };
  }, [
    currentPath,
    initialHealieMe,
    initialProfileState,
    isBookingRedirect,
    resolvedNextPath,
    router,
  ]);

  useEffect(
    () => () => {
      clearUserIdCopyTimeout();
    },
    [],
  );

  async function handleCopyUserId() {
    if (!userId) {
      return;
    }

    try {
      await navigator.clipboard.writeText(userId);
      clearUserIdCopyTimeout();
      setUserIdCopied(true);
      userIdCopyTimeoutRef.current = setTimeout(() => {
        setUserIdCopied(false);
        userIdCopyTimeoutRef.current = null;
      }, USER_ID_COPY_SUCCESS_VISIBLE_MS);
    } catch {
      setUserIdCopied(false);
    }
  }

  const healieDisplayName = fullName.trim() || "Your Healie profile";
  const age = computeAgeFromDateOfBirth(dateOfBirth);
  const genderLabel =
    formatHealieGenderLabel(gender || null, genderSelfDescribe) ??
    "Gender not set";
  const profileSummary = useMemo(
    () => [
      age !== null ? `${age} years old` : "Age not set",
      genderLabel,
      phoneNumber.trim() || "Phone not set",
    ],
    [age, genderLabel, phoneNumber],
  );
  const savedProfileDetails = useMemo(
    () => [
      {
        label: "Full name",
        value: fullName.trim() || "Full name not set",
      },
      {
        label: "Date of birth",
        value: formatDateOfBirth(dateOfBirth),
      },
      {
        label: "Age",
        value:
          age !== null ? `${age} year${age === 1 ? "" : "s"}` : "Age not set",
      },
      {
        label: "Gender",
        value: genderLabel,
      },
      {
        label: "Phone number",
        value: phoneNumber.trim() || "Phone number not set",
      },
      {
        label: "Email",
        value: email || "Email not set",
      },
    ],
    [age, dateOfBirth, email, fullName, genderLabel, phoneNumber],
  );

  function resetFormToSavedProfile() {
    if (!savedProfile) {
      return;
    }

    setUserId(savedProfile.userId);
    setEmail(savedProfile.email);
    setFullName(savedProfile.fullName);
    setPhotoPath(savedProfile.photoPath);
    setPhotoUrl(savedProfile.photoUrl);
    setDateOfBirth(savedProfile.dateOfBirth);
    setGender(savedProfile.gender);
    setGenderSelfDescribe(savedProfile.genderSelfDescribe);
    setPhoneNumber(savedProfile.phoneNumber);
    setPhotoError(null);
    setPhotoMessage(null);
  }

  async function handlePhotoSelection(file: File | null) {
    if (!file) {
      return;
    }

    setPhotoError(null);
    setPhotoMessage(null);
    setUploadingPhoto(true);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        router.replace(
          buildAuthHref({ nextPath: currentPath, type: "healie" }),
        );
        throw new Error("Please sign in again to upload your photo.");
      }

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/healie/photo", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });
      const data = (await response.json()) as HealiePhotoUploadResponse;

      if (!response.ok || "error" in data) {
        throw new Error(
          "error" in data ? data.error : "Failed to upload the Healie photo.",
        );
      }

      setPhotoPath(data.photo_path);
      setPhotoUrl(data.photo_url);
      setPhotoMessage("Photo ready. Save your profile to keep this change.");
    } catch (caughtError) {
      setPhotoError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to upload the Healie photo.",
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handlePhotoRemoval() {
    setPhotoPath(null);
    setPhotoUrl(null);
    setPhotoError(null);
    setPhotoMessage("Photo removed. Save your profile to keep this change.");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setInfo(null);

    try {
      const data = (await clientAuthedFetchJson("/api/healie/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        defaultErrorMessage: "Failed to save your consultation profile.",
        body: JSON.stringify({
          full_name: fullName.trim(),
          date_of_birth: dateOfBirth,
          gender: gender || null,
          gender_self_describe:
            gender === "self_describe" ? genderSelfDescribe.trim() : null,
          phone_number: phoneNumber.trim(),
          photo_path: photoPath,
        }),
      })) as HealieProfileResponse;

      if ("error" in data) {
        throw new Error(
          "error" in data
            ? data.error
            : "Failed to save your consultation profile.",
        );
      }

      if (isBookingRedirect) {
        router.replace(resolvedNextPath);
        return;
      }

      setSavedProfile({
        userId,
        email,
        fullName: fullName.trim(),
        photoPath,
        photoUrl,
        dateOfBirth,
        gender,
        genderSelfDescribe:
          gender === "self_describe" ? genderSelfDescribe.trim() : "",
        phoneNumber: phoneNumber.trim(),
      });
      setFullName(fullName.trim());
      setGenderSelfDescribe(
        gender === "self_describe" ? genderSelfDescribe.trim() : "",
      );
      setPhoneNumber(phoneNumber.trim());
      setEditingProfile(false);
      setPhotoMessage(null);
      setPhotoError(null);
      setInfo("Your consultation profile was updated.");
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

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.card}>
          {error ? (
            <div className={`${styles.statusCard} ${styles.errorCard}`}>
              {error}
            </div>
          ) : null}
          {info ? (
            <div className={`${styles.statusCard} ${styles.infoCard}`}>
              {info}
            </div>
          ) : null}

          {loading ? (
            <div className={styles.loadingState}>
              <p className={styles.formBody}>
                Checking your account and saved consultation details.
              </p>
            </div>
          ) : editingProfile ? (
            <>
              <div className={styles.formHeader}>
                <div>
                  <p className={styles.kicker}>Consultation profile</p>
                  <h2 className={styles.formTitle}>
                    Edit consultation-ready details
                  </h2>
                  <p className={styles.formBody}>
                    Age is calculated from your date of birth and shared with
                    healers as part of your consultation profile.
                  </p>
                </div>
                <button
                  className={styles.secondaryLink}
                  type="button"
                  onClick={() => {
                    if (isBookingRedirect) {
                      router.replace(resolvedNextPath);
                      return;
                    }

                    resetFormToSavedProfile();
                    setEditingProfile(false);
                    setInfo(null);
                  }}
                  disabled={saving}
                >
                  {isBookingRedirect ? "Back to booking" : "Cancel"}
                </button>
              </div>

              <form className={styles.form} onSubmit={handleSubmit}>
                <div className={styles.photoSection}>
                  <div className={styles.photoPreview}>
                    <div className={styles.photoFrame}>
                      <ProfilePhoto
                        src={photoUrl}
                        alt={`${healieDisplayName} profile photo`}
                        size="lg"
                        className={styles.profilePhoto}
                      />
                      {photoUrl || photoPath ? (
                        <button
                          type="button"
                          className={styles.photoRemoveButton}
                          onClick={handlePhotoRemoval}
                          disabled={saving || uploadingPhoto}
                          aria-label="Remove Healie profile photo"
                        >
                          <svg
                            viewBox="0 0 20 20"
                            focusable="false"
                            aria-hidden="true"
                          >
                            <path d="M7.2 5.2V4a1.2 1.2 0 0 1 1.2-1.2h3.2A1.2 1.2 0 0 1 12.8 4v1.2M4.8 5.2h10.4M6.1 7.4l.5 8.1a1.4 1.4 0 0 0 1.4 1.3h4a1.4 1.4 0 0 0 1.4-1.3l.5-8.1M8.7 9.1v5.1M11.3 9.1v5.1" />
                          </svg>
                        </button>
                      ) : null}
                    </div>
                    <div className={styles.photoCopy}>
                      <span className={styles.label}>Profile photo</span>
                      <p className={styles.photoBody}>
                        Add a clear profile photo so your healer can recognize
                        your consultation record quickly.
                      </p>
                      <label className={styles.photoButton}>
                        <input
                          className={styles.fileInput}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(event) => {
                            void handlePhotoSelection(
                              event.target.files?.[0] ?? null,
                            );
                            event.currentTarget.value = "";
                          }}
                          disabled={saving || uploadingPhoto}
                        />
                        {uploadingPhoto
                          ? "Uploading photo..."
                          : photoUrl
                            ? "Replace photo"
                            : "Upload photo"}
                      </label>
                    </div>
                  </div>

                  {photoMessage ? (
                    <p className={styles.photoMessage}>{photoMessage}</p>
                  ) : null}
                  {photoError ? (
                    <p className={styles.photoError}>{photoError}</p>
                  ) : null}
                </div>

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
                      setGender(
                        (event.target.value as
                          | HealieConsultationGender
                          | "") || "",
                      )
                    }
                    disabled={saving}
                    required
                  >
                    <option value="">Select gender</option>
                    {HEALIE_CONSULTATION_GENDER_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                {gender === "self_describe" ? (
                  <label className={styles.field}>
                    <span className={styles.label}>
                      How would you like to describe your gender?
                    </span>
                    <input
                      className={styles.input}
                      type="text"
                      value={genderSelfDescribe}
                      onChange={(event) =>
                        setGenderSelfDescribe(event.target.value)
                      }
                      placeholder="Enter your preferred description"
                      disabled={saving}
                      required
                    />
                  </label>
                ) : null}

                <div className={styles.actions}>
                  <button
                    className={styles.primaryButton}
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? "Saving profile..." : "Save consultation profile"}
                  </button>
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    onClick={() => {
                      if (isBookingRedirect) {
                        router.replace(resolvedNextPath);
                        return;
                      }

                      resetFormToSavedProfile();
                      setEditingProfile(false);
                      setInfo(null);
                    }}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </>
          ) : (
            <article className={styles.profileViewCard}>
              <div className={styles.profileViewHeader}>
                <div>
                  <p className={styles.kicker}>Consultation profile</p>
                  <h2 className={styles.formTitle}>
                    Your saved consultation details
                  </h2>
                  <p className={styles.formBody}>
                    These details help healers prepare before an appointment and
                    keep your booking flow quicker.
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.profileEditButton}
                  onClick={() => {
                    setInfo(null);
                    setEditingProfile(true);
                  }}
                >
                  <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                    <path d="M4 14.8V17h2.2L15.1 8.1l-2.2-2.2L4 14.8Z" />
                    <path d="m11.8 7 2.2 2.2" />
                  </svg>
                  <span>Edit profile</span>
                </button>
              </div>

              <div className={styles.profileViewIdentity}>
                <PhotoInitialsAvatar
                  src={photoUrl}
                  initials={getHealieInitials(healieDisplayName)}
                  className={styles.profileAvatar}
                  imageClassName={styles.profileAvatarImage}
                />
                <div className={styles.profileViewIdentityCopy}>
                  <h3 className={styles.profileViewName}>
                    {healieDisplayName}
                  </h3>
                  {userId ? (
                    <p className={styles.profileViewUserId}>
                      <span className={styles.profileViewUserIdText}>
                        <span className={styles.profileViewUserIdLabel}>
                          User ID:
                        </span>{" "}
                        <span>{userId}</span>
                      </span>
                      <button
                        type="button"
                        className={styles.profileViewUserIdCopyButton}
                        onClick={handleCopyUserId}
                        aria-label={
                          userIdCopied ? "User ID copied" : "Copy user ID"
                        }
                        title={userIdCopied ? "Copied" : "Copy user ID"}
                      >
                        {userIdCopied ? (
                          <svg
                            viewBox="0 0 20 20"
                            focusable="false"
                            aria-hidden="true"
                          >
                            <path d="m5.3 10.5 2.9 2.9 6.5-6.8" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 20 20"
                            focusable="false"
                            aria-hidden="true"
                          >
                            <rect
                              x="7"
                              y="5"
                              width="8.5"
                              height="10.5"
                              rx="1.8"
                            />
                            <path d="M5 13V4.8A1.8 1.8 0 0 1 6.8 3h6.2" />
                          </svg>
                        )}
                      </button>
                    </p>
                  ) : null}
                  {email ? (
                    <p className={styles.profileEmail}>
                      <span
                        className={styles.profileEmailIcon}
                        aria-hidden="true"
                      >
                        {renderProfileCardTitleIcon("Email")}
                      </span>
                      <span>{email}</span>
                    </p>
                  ) : null}
                  <div className={styles.summaryChipRow}>
                    {profileSummary.map((entry) => (
                      <span key={entry} className={styles.summaryChip}>
                        {entry}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className={styles.profileDetailGrid}>
                {savedProfileDetails.map((entry) => (
                  <div key={entry.label} className={styles.profileDetailCard}>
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

              <div className={styles.profileViewNote}>
                <p className={styles.profileDetailTitle}>
                  <span className={styles.profileDetailIcon} aria-hidden="true">
                    {renderProfileCardTitleIcon("Date of birth")}
                  </span>
                  <span>Appointment Note</span>
                </p>
                <p className={styles.formBody}>
                  Your age is calculated from your date of birth and shared with
                  healers only when you book consultation support.
                </p>
              </div>
            </article>
          )}
        </section>
        <EivaPlanManagementCard returnPath={currentPath} />
      </div>
    </main>
  );
}
