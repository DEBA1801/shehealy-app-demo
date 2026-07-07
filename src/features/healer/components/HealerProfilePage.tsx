"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import HealerProfileEditor, {
  createEmptyHealerProfileFormValue,
  type HealerProfileFormValue,
} from "./HealerProfileEditor.tsx";
import { HealerPortalLoadingState } from "./HealerPortalStates.tsx";
import styles from "./HealerProfilePage.module.css";
import { sanitizeHealerProfileConsultationModes } from "../lib/healerConsultationModes.ts";
import { beautifyErrorMessage } from "../lib/healerError";
import type { HealerEducationEntry } from "@/src/features/healer/lib/healerAuth";
import {
  clientAuthedFetchJson,
  getClientAccessToken,
  getClientSession,
} from "@/src/shared/lib/clientSession";
import { formatHealerDisplayName as formatHealerDisplayName } from "@/src/shared/lib/healerName";
import type { HealerSalutation } from "@/src/shared/lib/healerName";
import type { HealerSpecialization } from "@/src/shared/lib/healerSpecialization";
import { SUCCESS_TOAST_AUTO_DISMISS_MS } from "@/src/shared/lib/toast";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";

const PROFILE_SAVE_SUCCESS_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;
const CALENDAR_TOAST_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;
const USER_ID_COPY_SUCCESS_VISIBLE_MS = 2000;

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

type GoogleCalendarConnectionSummary = {
  connected: boolean;
  google_account_email: string | null;
  selected_calendar_id: string | null;
  selected_calendar_summary: string | null;
  sync_enabled: boolean;
  sync_status: "not_connected" | "connected" | "error" | "disconnected";
  last_error: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
};

type GoogleCalendarOption = {
  id: string;
  summary: string;
  primary: boolean;
  access_role: string;
};

type GoogleCalendarState = {
  connection: GoogleCalendarConnectionSummary;
  calendars: GoogleCalendarOption[];
};

type GoogleCalendarConnectResponse = { auth_url: string } | { error: string };
type GoogleCalendarCalendarsResponse = GoogleCalendarState | { error: string };
type GoogleCalendarSettingsResponse =
  | { connection: GoogleCalendarConnectionSummary }
  | { error: string };
type GoogleCalendarResyncResponse =
  | {
      success: true;
      result: {
        queued: number;
        dispatched: {
          attempted: number;
          succeeded: number;
          failed: number;
          cancelled: number;
        };
      };
    }
  | { error: string };

type CalendarToast = {
  title: string;
  body: string;
};

function mapProfileToFormValue(
  profile: Extract<HealerMeResponse, { authenticated: true }>["profile"],
  fullName: string,
): HealerProfileFormValue {
  if (!profile) {
    return createEmptyHealerProfileFormValue(fullName);
  }

  const primarySpecialization =
    profile.specializations.find((entry) => entry.is_primary) ??
    profile.specializations[0];

  return {
    salutation: profile.salutation,
    specialization: profile.specialization ?? "",
    fullName,
    photoPath: profile.photo_path,
    photoUrl: profile.photo_url,
    phoneNumber: profile.phone_number ?? "",
    licenseNumber: profile.license_number ?? "",
    yearsExperience: String(profile.years_experience ?? ""),
    bio: profile.bio,
    languages: profile.languages.join(", "),
    education: profile.education ?? [],
    specializationIds: profile.specializations.map((entry) => entry.id),
    primarySpecializationId: primarySpecialization?.id ?? null,
    consultationModes: sanitizeHealerProfileConsultationModes(
      profile.consultation_modes,
    ),
    feeAmount: profile.fee_amount ? String(profile.fee_amount) : "",
    isAcceptingHealies: profile.is_accepting_healies,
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
    case "Primary expertise":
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
    case "License/RCI Number":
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
    case "Education":
      return (
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <path d="M10 2.5 3 6.2v6.4l7 3.7 7-3.7V6.2L10 2.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3 6.2V13l7 3.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M17 6.2V13l-7 3.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M10 6.2v10.1" fill="none" stroke="currentColor" strokeWidth="1.8" />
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
    case "Profile Status":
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
    case "Expertise":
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

export default function HealerProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSucceeded, setSaveSucceeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveSucceededTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const calendarToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const userIdCopyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [healer, setHealer] = useState<Extract<
    HealerMeResponse,
    { authenticated: true }
  > | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [specializationOptions, setSpecializationOptions] = useState<
    Extract<
      HealerMeResponse,
      { authenticated: true }
    >["available_specializations"]
  >([]);
  const [calendarState, setCalendarState] =
    useState<GoogleCalendarState | null>(null);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarSaving, setCalendarSaving] = useState(false);
  const [calendarMessage, setCalendarMessage] = useState<string | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarToast, setCalendarToast] = useState<CalendarToast | null>(null);
  const [selectedCalendarId, setSelectedCalendarId] = useState("");
  const [calendarSyncEnabled, setCalendarSyncEnabled] = useState(false);
  const [userIdCopied, setUserIdCopied] = useState(false);

  function clearSaveSucceededTimeout() {
    if (saveSucceededTimeoutRef.current) {
      clearTimeout(saveSucceededTimeoutRef.current);
      saveSucceededTimeoutRef.current = null;
    }
  }

  function clearCalendarToastTimeout() {
    if (calendarToastTimeoutRef.current) {
      clearTimeout(calendarToastTimeoutRef.current);
      calendarToastTimeoutRef.current = null;
    }
  }

  function clearUserIdCopyTimeout() {
    if (userIdCopyTimeoutRef.current) {
      clearTimeout(userIdCopyTimeoutRef.current);
      userIdCopyTimeoutRef.current = null;
    }
  }

  function showCalendarToast(toast: CalendarToast) {
    clearCalendarToastTimeout();
    setCalendarToast(toast);
    calendarToastTimeoutRef.current = setTimeout(() => {
      setCalendarToast(null);
      calendarToastTimeoutRef.current = null;
    }, CALENDAR_TOAST_VISIBLE_MS);
  }

  useEffect(() => {
    let active = true;

    async function loadHealerProfilePage() {
      setLoading(true);
      setError(null);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          router.replace("/auth?type=healer&next=%2Fhealer%2Fprofile");
          return;
        }

        const accessToken = session.access_token;
        const response = await fetch("/api/healer/me", {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        const data = (await response.json()) as HealerMeResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !data.authenticated) {
          throw new Error(
            !response.ok && "error" in data
              ? data.error
              : "Failed to load healer profile.",
          );
        }

        if (!data.profile_complete) {
          router.replace("/healer/onboarding?next=%2Fhealer%2Fprofile");
          return;
        }

        setHealer(data);
        setEditingProfile(false);
        setSpecializationOptions(data.available_specializations);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading your healer profile.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadHealerProfilePage();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!healer?.profile) {
      return;
    }

    let active = true;

    async function loadCalendarSync() {
      setCalendarLoading(true);
      setCalendarError(null);

      try {
        const data =
          await clientAuthedFetchJson<GoogleCalendarCalendarsResponse>(
            "/api/healer/calendar/google/calendars",
            {
              defaultErrorMessage: "Failed to load Google Calendar sync.",
            },
          );

        if (!active) {
          return;
        }

        if ("error" in data) {
          throw new Error(data.error);
        }

        setCalendarState(data);
        setSelectedCalendarId(data.connection.selected_calendar_id ?? "");
        setCalendarSyncEnabled(data.connection.sync_enabled);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setCalendarError(
          caughtError instanceof Error
            ? caughtError.message
            : "Failed to load Google Calendar sync.",
        );
      } finally {
        if (active) {
          setCalendarLoading(false);
        }
      }
    }

    void loadCalendarSync();

    return () => {
      active = false;
    };
  }, [healer?.profile]);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const calendarStatus = searchParams.get("calendar");
    const reason = searchParams.get("reason");

    if (calendarStatus === "connected") {
      setCalendarMessage(null);
      showCalendarToast({
        title: "Google Calendar connected",
        body: "Confirmed appointments can now sync to the selected calendar.",
      });
      // Clean up URL params
      router.replace("/healer/profile");
    } else if (calendarStatus === "error") {
      setCalendarError(reason || "Failed to connect Google Calendar.");
      // Clean up URL params
      router.replace("/healer/profile");
    }
  }, [router]);

  const profileValue = useMemo(
    () =>
      mapProfileToFormValue(
        healer?.profile ?? null,
        healer?.user.full_name ?? "",
      ),
    [healer],
  );

  const verificationStatusLabel = healer?.profile
    ? formatVerificationStatus(healer.profile.verification_status)
    : "";
  const verificationStatusClassName = healer?.profile
    ? getVerificationStatusClassName(healer.profile.verification_status)
    : "";
  const isHealerVerified = healer?.profile?.verification_status === "verified";
  const healerDisplayName = formatHealerDisplayName(
    healer?.user.full_name,
    "Healer profile",
    healer?.profile?.salutation,
  );

  const settingsSummary = useMemo(() => {
    if (!healer?.profile) {
      return [];
    }

    const primarySpecialization =
      healer.profile.specializations.find((entry) => entry.is_primary)?.name ??
      healer.profile.specializations[0]?.name ??
      "Expertise not set";
    const consultationModes = sanitizeHealerProfileConsultationModes(
      healer.profile.consultation_modes,
    )
      .map((entry) => toTitleCaseLabel(entry))
      .join(", ");

    return [
      primarySpecialization,
      consultationModes || "Consultation modes not set",
      healer.profile.fee_amount
        ? `Fee ₹${healer.profile.fee_amount}`
        : "Fee not set",
      healer.profile.is_accepting_healies
        ? "Visible to healies"
        : "Hidden from healies",
    ];
  }, [healer]);

  const savedProfileDetails = useMemo(() => {
    if (!healer?.profile) {
      return [];
    }

    const primarySpecialization =
      healer.profile.specializations.find((entry) => entry.is_primary)?.name ??
      healer.profile.specializations[0]?.name ??
      "Expertise not set";
    const languages =
      healer.profile.languages
        .map((entry) => entry.trim())
        .filter(Boolean)
        .join(", ") || "Languages not set";
    const consultationModes =
      sanitizeHealerProfileConsultationModes(healer.profile.consultation_modes)
        .map((entry) => toTitleCaseLabel(entry))
        .join(", ") || "Consultation modes not set";

    return [
      {
        label: "Primary expertise",
        value: primarySpecialization,
      },
      {
        label: "Years of experience",
        value: `${healer.profile.years_experience ?? 0} year${
          healer.profile.years_experience === 1 ? "" : "s"
        }`,
      },
      {
        label: "License/RCI Number",
        value: healer.profile.license_number || "Not provided",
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
        value: healer.profile.fee_amount
          ? `₹${healer.profile.fee_amount}`
          : "Fee not set",
      },
      {
        label: "Directory visibility",
        value: healer.profile.is_accepting_healies
          ? "Accepting new healies"
          : "Not accepting new healies",
      },
      {
        label: "Profile Status",
        value: verificationStatusLabel || "Profile status not set",
      },
    ];
  }, [healer?.profile, verificationStatusLabel]);

  const specializationNames = useMemo(() => {
    if (!healer?.profile) {
      return [];
    }

    return healer.profile.specializations.map((entry) => entry.name);
  }, [healer?.profile]);

  useEffect(
    () => () => {
      if (saveSucceededTimeoutRef.current) {
        clearTimeout(saveSucceededTimeoutRef.current);
      }
      clearCalendarToastTimeout();
      clearUserIdCopyTimeout();
    },
    [],
  );

  async function handleCopyUserId() {
    const userId = healer?.user.id;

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

  async function handleProfileSubmit(value: HealerProfileFormValue) {
    setSaving(true);
    setSaveSucceeded(false);
    clearSaveSucceededTimeout();
    setError(null);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        router.replace("/auth?type=healer&next=%2Fhealer%2Fprofile");
        return;
      }

      const response = await fetch("/api/healer/onboarding", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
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
            .split(",")
            .map((entry) => entry.trim())
            .filter(Boolean),
          education: value.education,
          specialization_ids: value.specializationIds,
          primary_specialization_id: value.primarySpecializationId,
          consultation_modes: sanitizeHealerProfileConsultationModes(
            value.consultationModes,
          ),
          fee_amount: value.feeAmount.trim() ? Number(value.feeAmount) : null,
          fee_currency: "INR",
          is_accepting_healies: value.isAcceptingHealies,
        }),
      });

      const data = (await response.json()) as HealerOnboardingResponse;

      if (!response.ok || "error" in data) {
        throw new Error(
          "error" in data ? data.error : "Failed to save your healer profile.",
        );
      }

      setHealer((current) =>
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
                    phone_number: value.phoneNumber.trim(),
                    salutation: value.salutation,
                    specialization: value.specialization || null,
                    license_number: value.licenseNumber.trim(),
                    photo_path: value.photoPath,
                    photo_url: value.photoUrl,
                    years_experience: Number(value.yearsExperience),
                    bio: value.bio.trim(),
                    languages: value.languages
                      .split(",")
                      .map((entry) => entry.trim())
                      .filter(Boolean),
                    education: value.education,
                    specializations: specializationOptions
                      .filter((entry) =>
                        value.specializationIds.includes(entry.id),
                      )
                      .map((entry) => ({
                        ...entry,
                        is_primary: value.primarySpecializationId === entry.id,
                      })),
                    consultation_modes: sanitizeHealerProfileConsultationModes(
                      value.consultationModes,
                    ),
                    fee_amount: value.feeAmount.trim()
                      ? Number(value.feeAmount)
                      : null,
                    fee_currency: "INR",
                    is_accepting_healies: value.isAcceptingHealies,
                  }
                : null,
            }
          : current,
      );

      setSaveSucceeded(true);
      saveSucceededTimeoutRef.current = setTimeout(() => {
        setSaveSucceeded(false);
        setEditingProfile(false);
        saveSucceededTimeoutRef.current = null;
      }, PROFILE_SAVE_SUCCESS_VISIBLE_MS);
    } catch (caughtError) {
      setSaveSucceeded(false);
      setError(
        beautifyErrorMessage(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while saving your profile."
        )
      );
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload(file: File) {
    setError(null);

    const accessToken = await getClientAccessToken();

    if (!accessToken) {
      router.replace("/auth?type=healer&next=%2Fhealer%2Fprofile");
      throw new Error("Please sign in again to upload your photo.");
    }

    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch("/api/healer/photo", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    const data = (await response.json()) as HealerPhotoUploadResponse;

    if (!response.ok || "error" in data) {
      throw new Error(
        "error" in data ? data.error : "Failed to upload the healer photo.",
      );
    }

    return {
      photoPath: data.photo_path,
      photoUrl: data.photo_url,
    };
  }

  async function handleConnectGoogleCalendar() {
    setCalendarSaving(true);
    setCalendarError(null);
    setCalendarMessage(null);

    try {
      const data = await clientAuthedFetchJson<GoogleCalendarConnectResponse>(
        "/api/healer/calendar/google/connect?returnPath=%2Fhealer%2Fprofile",
        {
          defaultErrorMessage: "Unable to start Google Calendar connection.",
        },
      );

      if ("error" in data) {
        throw new Error(data.error);
      }

      window.location.href = data.auth_url;
    } catch (caughtError) {
      setCalendarError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to start Google Calendar connection.",
      );
      setCalendarSaving(false);
    }
  }

  async function handleSaveGoogleCalendarSettings() {
    setCalendarSaving(true);
    setCalendarError(null);
    setCalendarMessage(null);

    try {
      const data = await clientAuthedFetchJson<GoogleCalendarSettingsResponse>(
        "/api/healer/calendar/google/settings",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            selected_calendar_id: selectedCalendarId || null,
            sync_enabled: calendarSyncEnabled,
          }),
          defaultErrorMessage: "Unable to save Google Calendar settings.",
        },
      );

      if ("error" in data) {
        throw new Error(data.error);
      }

      setCalendarState((current) =>
        current
          ? {
              ...current,
              connection: data.connection,
            }
          : current,
      );
      setSelectedCalendarId(data.connection.selected_calendar_id ?? "");
      setCalendarSyncEnabled(data.connection.sync_enabled);
      setCalendarMessage("Google Calendar settings saved.");
    } catch (caughtError) {
      setCalendarError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to save Google Calendar settings.",
      );
    } finally {
      setCalendarSaving(false);
    }
  }

  async function handleDisconnectGoogleCalendar() {
    setCalendarSaving(true);
    setCalendarError(null);
    setCalendarMessage(null);

    try {
      const data = await clientAuthedFetchJson<GoogleCalendarSettingsResponse>(
        "/api/healer/calendar/google/disconnect",
        {
          method: "POST",
          defaultErrorMessage: "Unable to disconnect Google Calendar.",
        },
      );

      if ("error" in data) {
        throw new Error(data.error);
      }

      setCalendarState((current) =>
        current
          ? {
              ...current,
              connection: data.connection,
              calendars: [],
            }
          : {
              connection: data.connection,
              calendars: [],
            },
      );
      setSelectedCalendarId("");
      setCalendarSyncEnabled(false);
      setCalendarMessage("Google Calendar disconnected.");
    } catch (caughtError) {
      setCalendarError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to disconnect Google Calendar.",
      );
    } finally {
      setCalendarSaving(false);
    }
  }

  async function handleResyncGoogleCalendar() {
    setCalendarSaving(true);
    setCalendarError(null);
    setCalendarMessage(null);

    try {
      const data = await clientAuthedFetchJson<GoogleCalendarResyncResponse>(
        "/api/healer/calendar/google/resync",
        {
          method: "POST",
          defaultErrorMessage: "Unable to resync Google Calendar.",
        },
      );

      if ("error" in data) {
        throw new Error(data.error);
      }

      setCalendarMessage(
        `Queued ${data.result.queued} appointment${data.result.queued === 1 ? "" : "s"} for Google Calendar sync.`,
      );
    } catch (caughtError) {
      setCalendarError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to resync Google Calendar.",
      );
    } finally {
      setCalendarSaving(false);
    }
  }

  const calendarConnection = calendarState?.connection ?? null;
  const calendarConnected = Boolean(calendarConnection?.connected);
  const calendarStatusLabel = calendarConnection?.sync_enabled
    ? "Sync on"
    : "Connected";
  const selectedCalendarName = calendarConnected
    ? (calendarState?.calendars.find(
        (calendar) => calendar.id === selectedCalendarId,
      )?.summary ??
      calendarConnection?.selected_calendar_summary ??
      null)
    : null;
  const googleCalendarAccountEmail =
    calendarConnection?.google_account_email?.trim() || null;
  const showGoogleCalendarAccountEmail =
    calendarConnected &&
    Boolean(googleCalendarAccountEmail) &&
    googleCalendarAccountEmail?.toLowerCase() !==
      selectedCalendarName?.trim().toLowerCase();

  return (
    <main className={styles.shell}>
      {calendarToast ? (
        <div
          className={styles.toastViewport}
          role="status"
          aria-live="polite"
        >
          <div className={`${styles.toast} ${styles.successToast}`}>
            <span className={styles.toastIcon} aria-hidden="true">
              <svg viewBox="0 0 20 20" focusable="false">
                <path d="m5.8 10.4 2.6 2.6 5.8-6" />
              </svg>
            </span>
            <div className={styles.toastCopy}>
              <p className={styles.toastTitle}>{calendarToast.title}</p>
              <p className={styles.toastBody}>{calendarToast.body}</p>
            </div>
            <button
              type="button"
              className={styles.toastDismiss}
              onClick={() => {
                clearCalendarToastTimeout();
                setCalendarToast(null);
              }}
              aria-label="Dismiss Google Calendar success message"
            >
              <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                <path d="M6 6l8 8M14 6l-8 8" />
              </svg>
            </button>
          </div>
        </div>
      ) : null}
      <div className={styles.layout}>
        {loading ? (
          <HealerPortalLoadingState
            showHero
            metricCount={0}
            panelCount={2}
            title="Loading healer profile"
            body="Pulling together your profile settings and listing details."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Healer profile issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && healer?.profile ? (
          editingProfile ? (
            <section className={`${styles.panel} ${styles.settingsPanel}`}>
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
                  onClick={() => {
                    setEditingProfile(false);
                    setSaveSucceeded(false);
                    clearSaveSucceededTimeout();
                  }}
                  disabled={saving || saveSucceeded}
                >
                  Cancel
                </button>
              </div>

              <div className={styles.settingsEditorWrap}>
                <HealerProfileEditor
                  initialValue={profileValue}
                  specializationOptions={specializationOptions}
                  submitLabel="Save changes"
                  pending={saving}
                  succeeded={saveSucceeded}
                  variant="compact"
                  isVerifiedHealer={isHealerVerified}
                  onPhotoUpload={handlePhotoUpload}
                  onSubmit={handleProfileSubmit}
                />
              </div>
            </section>
          ) : (
            <>
              {/* Hero Banner */}
              <div className={styles.hero}>
                <div className={styles.heroCopy}>
                  <span className={styles.eyebrow}>Practice Profile</span>
                  <h1 className={styles.title}>Your Professional Profile</h1>
                  <p className={styles.body}>
                    Manage your directory visibility, professional listing, consultation details, and calendar sync.
                  </p>
                </div>
                <div className={styles.heroActions}>
                  <button
                    type="button"
                    className={styles.profileEditButton}
                    onClick={() => {
                      setSaveSucceeded(false);
                      clearSaveSucceededTimeout();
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
              </div>

              {/* Responsive Layout Grid */}
              <div className={styles.profileGrid}>
                <div className={styles.profileColMain}>
                  {/* Identity Card */}
                  <article className={`${styles.card} ${styles.identityCard}`}>
                    <div className={styles.profileViewIdentity}>
                      <div className={styles.profileViewPhotoFrame}>
                        <ProfilePhoto
                          src={healer.profile.photo_url}
                          alt={`${healerDisplayName} profile photo`}
                          size="lg"
                          className={styles.profileViewPhoto}
                        />
                        {isHealerVerified && healer.profile.photo_url ? (
                          <span
                            className={styles.profileVerifiedPhotoBadge}
                            aria-label="Verified healer"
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
                            {healerDisplayName}
                          </h3>
                          <span
                            className={`${styles.profileViewStatusBadge} ${verificationStatusClassName}`.trim()}
                          >
                            <span className={styles.statusBadgeIcon}>
                              {renderVerificationStatusIcon(
                                healer.profile.verification_status,
                              )}
                            </span>
                            <span>{verificationStatusLabel}</span>
                          </span>
                        </div>
                        <p className={styles.profileViewUserId}>
                          <span className={styles.profileViewUserIdText}>
                            <span className={styles.profileViewUserIdLabel}>
                              User ID:
                            </span>{" "}
                            <span>{healer.user.id}</span>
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
                              <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                                <path d="m5.3 10.5 2.9 2.9 6.5-6.8" />
                              </svg>
                            ) : (
                              <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                                <rect x="7" y="5" width="8.5" height="10.5" rx="1.8" />
                                <path d="M5 13V4.8A1.8 1.8 0 0 1 6.8 3h6.2" />
                              </svg>
                            )}
                          </button>
                        </p>
                        {healer.user.email ? (
                          <p className={styles.profileViewEmail}>
                            <span className={styles.profileEmailIcon} aria-hidden="true">
                              <svg viewBox="0 0 18 18" focusable="false">
                                <rect x="2.25" y="4.25" width="13.5" height="9.5" rx="2.2" />
                                <path d="M3.75 5.75 9 9.75l5.25-4" />
                              </svg>
                            </span>
                            <span>{healer.user.email}</span>
                          </p>
                        ) : null}
                        <div className={styles.settingsSummaryRow}>
                          {settingsSummary.map((entry) => (
                            <span key={entry} className={styles.settingsSummaryChip}>
                              {entry}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </article>

                  {/* Bio block card */}
                  <article className={`${styles.card} ${styles.growCard}`}>
                    <div className={styles.profileViewBioBlock}>
                      <p className={styles.profileDetailTitle}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          {renderProfileCardTitleIcon("Bio and services summary")}
                        </span>
                        <span>Bio and services summary</span>
                      </p>
                      <p className={styles.profileViewBio}>
                        {healer.profile.bio || "Bio and services summary not set."}
                      </p>
                    </div>
                  </article>

                  {/* Expertise list card */}
                  <article className={styles.card}>
                    <div className={styles.profileViewBioBlock}>
                      <p className={styles.profileDetailTitle}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          {renderProfileCardTitleIcon("Expertise")}
                        </span>
                        <span>Expertise & Focus Areas</span>
                      </p>
                      <div className={styles.settingsSummaryRow}>
                        {specializationNames.length > 0 ? (
                          specializationNames.map((entry) => (
                            <span key={entry} className={styles.settingsSummaryChip}>
                              {entry}
                            </span>
                          ))
                        ) : (
                          <span className={styles.settingsSummaryChip}>
                            Expertise not set
                          </span>
                        )}
                      </div>
                    </div>
                  </article>

                  {/* Education & Certifications Card */}
                  <article className={styles.card}>
                    <div className={styles.profileViewBioBlock}>
                      <p className={styles.profileDetailTitle}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          {renderProfileCardTitleIcon("Education")}
                        </span>
                        <span>Education & Certifications</span>
                      </p>
                      <div className={styles.credentialsList} style={{ width: "100%", marginTop: "12px" }}>
                        {(healer.profile.education ?? []).length > 0 ? (
                          (healer.profile.education ?? []).map((entry, index) => (
                            <div key={index} className={styles.credentialsRow} style={{ padding: "12px 0", borderBottom: index < healer.profile!.education.length - 1 ? "1px solid var(--color-shehealy-line-light, #f1f5f9)" : "none" }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                                <span style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--color-shehealy-ink)" }}>
                                  {entry.degree}
                                </span>
                                <span style={{ fontSize: "0.85rem", color: "var(--color-shehealy-muted)" }}>
                                  {entry.school_college}
                                </span>
                              </div>
                              <div style={{ fontSize: "0.85rem", fontWeight: 500, color: "var(--color-shehealy-ink)" }}>
                                Class of {entry.passing_year}
                              </div>
                            </div>
                          ))
                        ) : (
                          <p style={{ margin: 0, color: "var(--color-shehealy-muted)", fontSize: "0.88rem" }}>
                            No educational qualifications listed.
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                </div>

                <div className={styles.profileColSidebar}>
                  {/* Google Calendar Sync Card */}
                  <div className={styles.calendarCard}>
                    <div className={styles.profileViewHeader}>
                      <div>
                        <p className={styles.profileDetailTitle}>
                          <span className={styles.profileDetailIcon} aria-hidden="true">
                            <svg viewBox="0 0 20 20" focusable="false">
                              <rect x="3.2" y="4.2" width="13.6" height="12.2" rx="2" />
                              <path d="M6.2 2.8v3M13.8 2.8v3M3.2 8h13.6M6.4 11h2M11 11h2.6M6.4 13.8h2" />
                            </svg>
                          </span>
                          <span>Google Calendar sync</span>
                        </p>
                        {selectedCalendarName || showGoogleCalendarAccountEmail ? (
                          <div className={styles.settingsSummaryRow}>
                            {selectedCalendarName ? (
                              <span
                                className={`${styles.settingsSummaryChip} ${styles.calendarMetaChip}`}
                              >
                                Calendar: {selectedCalendarName}
                              </span>
                            ) : null}
                            {showGoogleCalendarAccountEmail ? (
                              <span
                                className={`${styles.settingsSummaryChip} ${styles.calendarMetaChip}`}
                              >
                                Account: {googleCalendarAccountEmail}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                      {calendarConnected ? (
                        <span
                          className={styles.calendarConnectedStatusPill}
                          aria-label="Google Calendar connected"
                        >
                          <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                            <path d="M5.2 10.4 8.5 13.6 15.1 6.8" />
                          </svg>
                          <span>{calendarStatusLabel}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={styles.profileEditButton}
                          onClick={handleConnectGoogleCalendar}
                          disabled={calendarLoading || calendarSaving}
                        >
                          <span>Connect Calendar</span>
                        </button>
                      )}
                    </div>

                    {calendarError ? (
                      <p className={styles.calendarStatusError}>{calendarError}</p>
                    ) : null}
                    {calendarMessage ? (
                      <p className={styles.calendarStatusSuccess}>{calendarMessage}</p>
                    ) : null}

                    {calendarConnected ? (
                      <div className={styles.calendarSettingsGrid}>
                        <label className={styles.fieldStack}>
                          <span className={styles.inputLabel}>Calendar</span>
                          <select
                            className={styles.input}
                            value={selectedCalendarId}
                            onChange={(event) => {
                              setSelectedCalendarId(event.target.value);
                              setCalendarMessage(null);
                            }}
                            disabled={calendarLoading || calendarSaving}
                          >
                            <option value="">Choose calendar</option>
                            {calendarState?.calendars.map((calendar) => (
                              <option key={calendar.id} value={calendar.id}>
                                {calendar.summary}
                                {calendar.primary ? " (Primary)" : ""}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className={styles.calendarToggleRow}>
                          <input
                            type="checkbox"
                            checked={calendarSyncEnabled}
                            onChange={(event) => {
                              setCalendarSyncEnabled(event.target.checked);
                              setCalendarMessage(null);
                            }}
                            disabled={calendarLoading || calendarSaving}
                          />
                          <span>Sync confirmed appointments</span>
                        </label>

                        <div className={styles.calendarActionRow}>
                          <button
                            type="button"
                            className={styles.profileEditButton}
                            onClick={handleSaveGoogleCalendarSettings}
                            disabled={
                              calendarLoading ||
                              calendarSaving ||
                              (calendarSyncEnabled && !selectedCalendarId)
                            }
                          >
                            <span>Save sync</span>
                          </button>
                          <button
                            type="button"
                            className={styles.profileEditButton}
                            onClick={handleResyncGoogleCalendar}
                            disabled={
                              calendarLoading ||
                              calendarSaving ||
                              !calendarSyncEnabled ||
                              !selectedCalendarId
                            }
                          >
                            <span>Resync</span>
                          </button>
                          <button
                            type="button"
                            className={styles.profileEditButton}
                            onClick={handleDisconnectGoogleCalendar}
                            disabled={calendarLoading || calendarSaving}
                          >
                            <span>Disconnect</span>
                          </button>
                        </div>
                      </div>
                    ) : calendarLoading ? (
                      <p className={styles.calendarStatusMuted}>
                        Loading calendar sync.
                      </p>
                    ) : null}
                  </div>

                  {/* Practice Credentials Card */}
                  <article className={`${styles.card} ${styles.credentialsCard} ${styles.growCard}`}>
                    <p className={styles.profileDetailTitle}>
                      <span className={styles.profileDetailIcon} aria-hidden="true">
                        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                          <rect x="4" y="3" width="12" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                          <path d="M7 7h6M7 10h6M7 13h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span>Practice Details</span>
                    </p>
                    <div className={styles.credentialsList}>
                      {savedProfileDetails.map((entry) => (
                        <div key={entry.label} className={styles.credentialsRow}>
                          <div className={styles.credentialsRowLabel}>
                            <span className={styles.credentialsRowIcon} aria-hidden="true">
                              {renderProfileCardTitleIcon(entry.label)}
                            </span>
                            <span>{entry.label}</span>
                          </div>
                          <div className={styles.credentialsRowValue}>
                            {entry.label === "Profile Status" ? (
                              <span
                                className={`${styles.profileViewStatusBadge} ${verificationStatusClassName}`.trim()}
                              >
                                <span className={styles.statusBadgeIcon}>
                                  {renderVerificationStatusIcon(
                                    healer.profile!.verification_status,
                                  )}
                                </span>
                                <span>{entry.value}</span>
                              </span>
                            ) : (
                              entry.value
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                </div>
              </div>
            </>
          )
        ) : null}
      </div>
    </main>
  );
}
