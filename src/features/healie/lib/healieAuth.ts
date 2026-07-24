import type { User } from "@supabase/supabase-js";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import {
  canUseHealieAccount,
  getAuthAccountType,
} from "../../../shared/lib/authAccountType.ts";
import {
  getHealieConsultationProfileMissingFields,
  type HealieConsultationGender,
  type HealieConsultationMissingField,
} from "@/src/features/healie/lib/healieProfile";
import { getEffectiveHealieAdminControls } from "@/src/features/healie/lib/healieAdminControls";
import { retryHealieProfileWriteAfterAuthUserRace } from "@/src/features/healie/lib/healieProfileWriteRetry";
import { syncAuthUserPhoneNumber } from "@/src/shared/lib/authOtpServer";
import {
  CURRENT_CONSENT_VERSION,
  requiresCurrentConsent,
} from "@/src/shared/lib/consent";
import { SESSION_EXPIRED_MESSAGE } from "@/src/shared/lib/customerSafeErrors";

export class HealieAuthError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = "HealieAuthError";
    this.statusCode = statusCode;
  }
}

export type HealieProfileRecord = {
  user_id: string;
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  consent_version: string | null;
  consent_accepted_at: string | null;
  date_of_birth: string | null;
  gender: HealieConsultationGender | null;
  gender_self_describe: string | null;
  phone_number: string | null;
  photo_path: string | null;
  created_at?: string;
  updated_at?: string;
};

type LegacyHealieProfileRecord = {
  user_id: string;
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  created_at?: string;
};

let healieProfilesSupportConsultationFields = true;
let healieProfilesSupportPhotoPath = true;

function isMissingHealieConsultationProfileColumnError(
  error: {
    message?: string | null;
    details?: string | null;
  } | null,
): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("healie_profiles.date_of_birth") ||
    combinedMessage.includes("healie_profiles.gender") ||
    combinedMessage.includes("healie_profiles.gender_self_describe") ||
    combinedMessage.includes("healie_profiles.phone_number") ||
    combinedMessage.includes("healie_profiles.updated_at") ||
    combinedMessage.includes("column date_of_birth does not exist") ||
    combinedMessage.includes("column gender does not exist") ||
    combinedMessage.includes("column gender_self_describe does not exist") ||
    combinedMessage.includes("column phone_number does not exist") ||
    combinedMessage.includes("column updated_at does not exist")
  );
}

function isMissingHealieProfilePhotoColumnError(
  error: {
    message?: string | null;
    details?: string | null;
  } | null,
): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("healie_profiles.photo_path") ||
    combinedMessage.includes("column photo_path does not exist")
  );
}

function normalizeLegacyHealieProfileRecord(
  entry: LegacyHealieProfileRecord,
): HealieProfileRecord {
  return {
    user_id: entry.user_id,
    consent_to_ai: entry.consent_to_ai,
    consent_to_data_processing: entry.consent_to_data_processing,
    consent_version: null,
    consent_accepted_at: null,
    date_of_birth: null,
    gender: null,
    gender_self_describe: null,
    phone_number: null,
    photo_path: null,
    created_at: entry.created_at,
    updated_at: undefined,
  };
}

function getBearerToken(request: Request): string | null {
  const authorizationHeader = request.headers.get("authorization");

  if (!authorizationHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authorizationHeader.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

export async function getAuthenticatedUserFromRequest(
  request: Request,
): Promise<User | null> {
  const accessToken = getBearerToken(request);

  if (!accessToken) {
    return null;
  }

  const { data, error } = await withTimeout(
    supabaseServer.auth.getUser(accessToken),
    8000,
  );

  if (error) {
    console.warn('Rejected invalid Healie session.', {
      code: error.code ?? null,
      status: error.status ?? null,
    });
    throw new HealieAuthError(SESSION_EXPIRED_MESSAGE, 401);
  }

  return data.user ?? null;
}

export async function requireAuthenticatedUserFromRequest(
  request: Request,
): Promise<User> {
  const user = await getAuthenticatedUserFromRequest(request);

  if (!user) {
    throw new HealieAuthError("Please sign in to continue.", 401);
  }

  const accountType = getAuthAccountType(user);

  if (!canUseHealieAccount(accountType)) {
    throw new HealieAuthError(
      "Please sign in with a Healie account to continue.",
      403,
    );
  }

  const adminControls = await getEffectiveHealieAdminControls(user.id);

  if (adminControls.access_status === "suspended") {
    throw new HealieAuthError(
      "Your access has been paused by the care team. Please contact support to continue.",
      403,
    );
  }

  return user;
}

export async function requireHealieFeatureAccess(params: {
  userId: string;
  feature: "bookings" | "chat";
}): Promise<void> {
  const adminControls = await getEffectiveHealieAdminControls(params.userId);

  if (adminControls.access_status === "suspended") {
    throw new HealieAuthError(
      "Your access has been paused by the care team. Please contact support to continue.",
      403,
    );
  }

  if (adminControls.manual_review_required) {
    throw new HealieAuthError(
      "Your next step needs manual review by the care team before you can continue.",
      403,
    );
  }

  if (
    params.feature === "bookings" &&
    adminControls.bookings_status === "paused"
  ) {
    throw new HealieAuthError(
      "New bookings are temporarily paused on your account. Please contact support to continue.",
      403,
    );
  }

  if (params.feature === "chat" && adminControls.chat_status === "paused") {
    throw new HealieAuthError(
      "Eiva chat is temporarily paused on your account. Please contact support to continue.",
      403,
    );
  }

  if (params.feature === "chat") {
    const profile = await getHealieProfileByUserId(params.userId);

    if (requiresCurrentConsent(profile)) {
      throw new HealieAuthError(
        "Please review and accept the current AI and data-processing consent in Healie onboarding before using Eiva.",
        403,
      );
    }
  }
}

export async function getHealieProfileByUserId(
  userId: string,
): Promise<HealieProfileRecord | null> {
  if (healieProfilesSupportConsultationFields) {
    const selectColumns = healieProfilesSupportPhotoPath
      ? "user_id, consent_to_ai, consent_to_data_processing, consent_version, consent_accepted_at, date_of_birth, gender, gender_self_describe, phone_number, photo_path, created_at, updated_at"
      : "user_id, consent_to_ai, consent_to_data_processing, consent_version, consent_accepted_at, date_of_birth, gender, gender_self_describe, phone_number, created_at, updated_at";
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from("healie_profiles")
          .select(selectColumns)
          .eq("user_id", userId)
          .maybeSingle<HealieProfileRecord>())(),
      8000,
    );

    if (!error) {
      return data ? { ...data, photo_path: data.photo_path ?? null } : null;
    }

    if (isMissingHealieProfilePhotoColumnError(error)) {
      healieProfilesSupportPhotoPath = false;
      return getHealieProfileByUserId(userId);
    }

    if (!isMissingHealieConsultationProfileColumnError(error)) {
      throw new Error(error.message || "Failed to load the healie profile.");
    }

    healieProfilesSupportConsultationFields = false;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healie_profiles")
        .select(
          "user_id, consent_to_ai, consent_to_data_processing, created_at",
        )
        .eq("user_id", userId)
        .maybeSingle<LegacyHealieProfileRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load the healie profile.");
  }

  return data ? normalizeLegacyHealieProfileRecord(data) : null;
}

export async function upsertHealieProfile(params: {
  userId: string;
  consentToAi: boolean;
  consentToDataProcessing: boolean;
  photoPath?: string | null;
}): Promise<HealieProfileRecord> {
  if (healieProfilesSupportConsultationFields) {
    const updatePayload: Record<string, unknown> = {
      user_id: params.userId,
      consent_to_ai: params.consentToAi,
      consent_to_data_processing: params.consentToDataProcessing,
      consent_version:
        params.consentToAi && params.consentToDataProcessing
          ? CURRENT_CONSENT_VERSION
          : null,
      consent_accepted_at:
        params.consentToAi && params.consentToDataProcessing
          ? new Date().toISOString()
          : null,
      updated_at: new Date().toISOString(),
    };

    if (healieProfilesSupportPhotoPath && params.photoPath !== undefined) {
      updatePayload.photo_path = params.photoPath;
    }

    const selectColumns = healieProfilesSupportPhotoPath
      ? "user_id, consent_to_ai, consent_to_data_processing, consent_version, consent_accepted_at, date_of_birth, gender, gender_self_describe, phone_number, photo_path, created_at, updated_at"
      : "user_id, consent_to_ai, consent_to_data_processing, consent_version, consent_accepted_at, date_of_birth, gender, gender_self_describe, phone_number, created_at, updated_at";
    const { data, error } = await retryHealieProfileWriteAfterAuthUserRace({
      write: () =>
        withTimeout(
          (async () =>
            supabaseServer
              .from("healie_profiles")
              .upsert(updatePayload, {
                onConflict: "user_id",
              })
              .select(selectColumns)
              .single<HealieProfileRecord>())(),
          8000,
        ),
    });

    if (!error) {
      if (!data) {
        throw new Error("Failed to save the healie profile.");
      }

      return { ...data, photo_path: data.photo_path ?? null };
    }

    if (isMissingHealieProfilePhotoColumnError(error)) {
      healieProfilesSupportPhotoPath = false;
      return upsertHealieProfile(params);
    }

    if (!isMissingHealieConsultationProfileColumnError(error)) {
      throw new Error(error.message || "Failed to save the healie profile.");
    }

    healieProfilesSupportConsultationFields = false;
  }

  const { data, error } = await retryHealieProfileWriteAfterAuthUserRace({
    write: () =>
      withTimeout(
        (async () =>
          supabaseServer
            .from("healie_profiles")
            .upsert(
              {
                user_id: params.userId,
                consent_to_ai: params.consentToAi,
                consent_to_data_processing: params.consentToDataProcessing,
              },
              {
                onConflict: "user_id",
              },
            )
            .select(
              "user_id, consent_to_ai, consent_to_data_processing, created_at",
            )
            .single<LegacyHealieProfileRecord>())(),
        8000,
      ),
  });

  if (error) {
    throw new Error(error.message || "Failed to save the healie profile.");
  }

  if (!data) {
    throw new Error("Failed to save the healie profile.");
  }

  return normalizeLegacyHealieProfileRecord(data);
}

export async function upsertHealieConsultationProfile(params: {
  userId: string;
  dateOfBirth: string;
  gender: HealieConsultationGender;
  genderSelfDescribe?: string | null;
  phoneNumber: string;
  photoPath?: string | null;
}): Promise<HealieProfileRecord> {
  if (!healieProfilesSupportConsultationFields) {
    throw new Error(
      "Consultation profile fields are not available yet because the latest healie profile migration has not been applied.",
    );
  }

  const updatePayload: Record<string, unknown> = {
    user_id: params.userId,
    date_of_birth: params.dateOfBirth,
    gender: params.gender,
    gender_self_describe: params.genderSelfDescribe?.trim() || null,
    phone_number: params.phoneNumber.trim(),
    updated_at: new Date().toISOString(),
  };

  if (healieProfilesSupportPhotoPath && params.photoPath !== undefined) {
    updatePayload.photo_path = params.photoPath;
  }

  const selectColumns = healieProfilesSupportPhotoPath
    ? "user_id, consent_to_ai, consent_to_data_processing, consent_version, consent_accepted_at, date_of_birth, gender, gender_self_describe, phone_number, photo_path, created_at, updated_at"
    : "user_id, consent_to_ai, consent_to_data_processing, consent_version, consent_accepted_at, date_of_birth, gender, gender_self_describe, phone_number, created_at, updated_at";
  const { data, error } = await retryHealieProfileWriteAfterAuthUserRace({
    write: () =>
      withTimeout(
        (async () =>
          supabaseServer
            .from("healie_profiles")
            .upsert(updatePayload, {
              onConflict: "user_id",
            })
            .select(selectColumns)
            .single<HealieProfileRecord>())(),
        8000,
      ),
  });

  if (error) {
    if (isMissingHealieProfilePhotoColumnError(error)) {
      healieProfilesSupportPhotoPath = false;
      return upsertHealieConsultationProfile(params);
    }

    if (isMissingHealieConsultationProfileColumnError(error)) {
      healieProfilesSupportConsultationFields = false;
      throw new Error(
        "Consultation profile fields are not available yet because the latest healie profile migration has not been applied.",
      );
    }

    throw new Error(
      error.message || "Failed to save the consultation profile.",
    );
  }

  await syncAuthUserPhoneNumber({
    userId: params.userId,
    phoneNumber: params.phoneNumber,
  });

  if (!data) {
    throw new Error("Failed to save the consultation profile.");
  }

  return { ...data, photo_path: data.photo_path ?? null };
}

export function getHealieFullNameFromUser(
  user: Pick<User, "user_metadata">,
): string | null {
  return typeof user.user_metadata?.full_name === "string"
    ? user.user_metadata.full_name
    : null;
}

export function getHealieConsultationProfileStatus(params: {
  fullName: string | null;
  profile: HealieProfileRecord | null;
}): {
  complete: boolean;
  missingFields: HealieConsultationMissingField[];
} {
  const missingFields = getHealieConsultationProfileMissingFields({
    full_name: params.fullName,
    date_of_birth: params.profile?.date_of_birth ?? null,
    gender: params.profile?.gender ?? null,
    gender_self_describe: params.profile?.gender_self_describe ?? null,
    phone_number: params.profile?.phone_number ?? null,
  });

  return {
    complete: missingFields.length === 0,
    missingFields,
  };
}

export function getHealieOnboardingStatus(params: {
  fullName: string | null;
  profile: HealieProfileRecord | null;
}): {
  complete: boolean;
  missingFields: Array<
    "full_name" | "consent_to_ai" | "consent_to_data_processing"
  >;
} {
  const missingFields: Array<
    "full_name" | "consent_to_ai" | "consent_to_data_processing"
  > = [];

  if (!params.profile) {
    missingFields.push("consent_to_ai", "consent_to_data_processing");
  } else {
    if (!params.profile.consent_to_ai) {
      missingFields.push("consent_to_ai");
    }

    if (!params.profile.consent_to_data_processing) {
      missingFields.push("consent_to_data_processing");
    }
  }

  if (!params.fullName?.trim()) {
    missingFields.push("full_name");
  }

  return {
    complete: missingFields.length === 0,
    missingFields,
  };
}

export async function updateHealieUserMetadata(params: {
  userId: string;
  fullName?: string | null;
}): Promise<void> {
  const normalizedFullName = params.fullName?.trim();

  if (!normalizedFullName) {
    return;
  }

  const { data: currentUser, error: currentUserError } = await withTimeout(
    supabaseServer.auth.admin.getUserById(params.userId),
    8000,
  );

  if (currentUserError) {
    throw new Error(
      currentUserError.message || "Failed to load the auth user.",
    );
  }

  const existingMetadata =
    currentUser.user?.user_metadata &&
    typeof currentUser.user.user_metadata === "object"
      ? currentUser.user.user_metadata
      : {};

  const { error: updateError } = await withTimeout(
    supabaseServer.auth.admin.updateUserById(params.userId, {
      user_metadata: {
        ...existingMetadata,
        full_name: normalizedFullName,
        role: "healie",
      },
    }),
    8000,
  );

  if (updateError) {
    throw new Error(
      updateError.message || "Failed to update the auth profile.",
    );
  }
}
