import type { User } from "@supabase/supabase-js";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import {
  canUsePatientAccount,
  getAuthAccountType,
} from "../../../shared/lib/authAccountType.ts";
import {
  getPatientConsultationProfileMissingFields,
  type PatientConsultationGender,
  type PatientConsultationMissingField,
} from "@/src/features/patient/lib/patientProfile";
import { getEffectivePatientAdminControls } from "@/src/features/patient/lib/patientAdminControls";
import { syncAuthUserPhoneNumber } from "@/src/shared/lib/authOtpServer";

export class PatientAuthError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = "PatientAuthError";
    this.statusCode = statusCode;
  }
}

export type PatientProfileRecord = {
  user_id: string;
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  date_of_birth: string | null;
  gender: PatientConsultationGender | null;
  gender_self_describe: string | null;
  phone_number: string | null;
  photo_path: string | null;
  created_at?: string;
  updated_at?: string;
};

type LegacyPatientProfileRecord = {
  user_id: string;
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  created_at?: string;
};

let patientProfilesSupportConsultationFields = true;
let patientProfilesSupportPhotoPath = true;

function isMissingPatientConsultationProfileColumnError(
  error: {
    message?: string | null;
    details?: string | null;
  } | null,
): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("patient_profiles.date_of_birth") ||
    combinedMessage.includes("patient_profiles.gender") ||
    combinedMessage.includes("patient_profiles.gender_self_describe") ||
    combinedMessage.includes("patient_profiles.phone_number") ||
    combinedMessage.includes("patient_profiles.updated_at") ||
    combinedMessage.includes("column date_of_birth does not exist") ||
    combinedMessage.includes("column gender does not exist") ||
    combinedMessage.includes("column gender_self_describe does not exist") ||
    combinedMessage.includes("column phone_number does not exist") ||
    combinedMessage.includes("column updated_at does not exist")
  );
}

function isMissingPatientProfilePhotoColumnError(
  error: {
    message?: string | null;
    details?: string | null;
  } | null,
): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("patient_profiles.photo_path") ||
    combinedMessage.includes("column photo_path does not exist")
  );
}

function normalizeLegacyPatientProfileRecord(
  entry: LegacyPatientProfileRecord,
): PatientProfileRecord {
  return {
    user_id: entry.user_id,
    consent_to_ai: entry.consent_to_ai,
    consent_to_data_processing: entry.consent_to_data_processing,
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
    throw new PatientAuthError(
      error.message || "Your session is invalid or expired.",
      401,
    );
  }

  return data.user ?? null;
}

export async function requireAuthenticatedUserFromRequest(
  request: Request,
): Promise<User> {
  const user = await getAuthenticatedUserFromRequest(request);

  if (!user) {
    throw new PatientAuthError("Please sign in to continue.", 401);
  }

  const accountType = getAuthAccountType(user);

  if (!canUsePatientAccount(accountType)) {
    throw new PatientAuthError(
      "Please sign in with a patient account to continue.",
      403,
    );
  }

  const adminControls = await getEffectivePatientAdminControls(user.id);

  if (adminControls.access_status === "suspended") {
    throw new PatientAuthError(
      "Your access has been paused by the care team. Please contact support to continue.",
      403,
    );
  }

  return user;
}

export async function requirePatientFeatureAccess(params: {
  userId: string;
  feature: "bookings" | "chat";
}): Promise<void> {
  const adminControls = await getEffectivePatientAdminControls(params.userId);

  if (adminControls.access_status === "suspended") {
    throw new PatientAuthError(
      "Your access has been paused by the care team. Please contact support to continue.",
      403,
    );
  }

  if (adminControls.manual_review_required) {
    throw new PatientAuthError(
      "Your next step needs manual review by the care team before you can continue.",
      403,
    );
  }

  if (
    params.feature === "bookings" &&
    adminControls.bookings_status === "paused"
  ) {
    throw new PatientAuthError(
      "New bookings are temporarily paused on your account. Please contact support to continue.",
      403,
    );
  }

  if (params.feature === "chat" && adminControls.chat_status === "paused") {
    throw new PatientAuthError(
      "Eiva chat is temporarily paused on your account. Please contact support to continue.",
      403,
    );
  }
}

export async function getPatientProfileByUserId(
  userId: string,
): Promise<PatientProfileRecord | null> {
  if (patientProfilesSupportConsultationFields) {
    const selectColumns = patientProfilesSupportPhotoPath
      ? "user_id, consent_to_ai, consent_to_data_processing, date_of_birth, gender, gender_self_describe, phone_number, photo_path, created_at, updated_at"
      : "user_id, consent_to_ai, consent_to_data_processing, date_of_birth, gender, gender_self_describe, phone_number, created_at, updated_at";
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from("patient_profiles")
          .select(selectColumns)
          .eq("user_id", userId)
          .maybeSingle<PatientProfileRecord>())(),
      8000,
    );

    if (!error) {
      return data ? { ...data, photo_path: data.photo_path ?? null } : null;
    }

    if (isMissingPatientProfilePhotoColumnError(error)) {
      patientProfilesSupportPhotoPath = false;
      return getPatientProfileByUserId(userId);
    }

    if (!isMissingPatientConsultationProfileColumnError(error)) {
      throw new Error(error.message || "Failed to load the patient profile.");
    }

    patientProfilesSupportConsultationFields = false;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("patient_profiles")
        .select(
          "user_id, consent_to_ai, consent_to_data_processing, created_at",
        )
        .eq("user_id", userId)
        .maybeSingle<LegacyPatientProfileRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load the patient profile.");
  }

  return data ? normalizeLegacyPatientProfileRecord(data) : null;
}

export async function upsertPatientProfile(params: {
  userId: string;
  consentToAi: boolean;
  consentToDataProcessing: boolean;
  photoPath?: string | null;
}): Promise<PatientProfileRecord> {
  if (patientProfilesSupportConsultationFields) {
    const updatePayload: Record<string, unknown> = {
      user_id: params.userId,
      consent_to_ai: params.consentToAi,
      consent_to_data_processing: params.consentToDataProcessing,
      updated_at: new Date().toISOString(),
    };

    if (patientProfilesSupportPhotoPath && params.photoPath !== undefined) {
      updatePayload.photo_path = params.photoPath;
    }

    const selectColumns = patientProfilesSupportPhotoPath
      ? "user_id, consent_to_ai, consent_to_data_processing, date_of_birth, gender, gender_self_describe, phone_number, photo_path, created_at, updated_at"
      : "user_id, consent_to_ai, consent_to_data_processing, date_of_birth, gender, gender_self_describe, phone_number, created_at, updated_at";
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from("patient_profiles")
          .upsert(updatePayload, {
            onConflict: "user_id",
          })
          .select(selectColumns)
          .single<PatientProfileRecord>())(),
      8000,
    );

    if (!error) {
      return { ...data, photo_path: data.photo_path ?? null };
    }

    if (isMissingPatientProfilePhotoColumnError(error)) {
      patientProfilesSupportPhotoPath = false;
      return upsertPatientProfile(params);
    }

    if (!isMissingPatientConsultationProfileColumnError(error)) {
      throw new Error(error.message || "Failed to save the patient profile.");
    }

    patientProfilesSupportConsultationFields = false;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("patient_profiles")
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
        .single<LegacyPatientProfileRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to save the patient profile.");
  }

  return normalizeLegacyPatientProfileRecord(data);
}

export async function upsertPatientConsultationProfile(params: {
  userId: string;
  dateOfBirth: string;
  gender: PatientConsultationGender;
  genderSelfDescribe?: string | null;
  phoneNumber: string;
  photoPath?: string | null;
}): Promise<PatientProfileRecord> {
  if (!patientProfilesSupportConsultationFields) {
    throw new Error(
      "Consultation profile fields are not available yet because the latest patient profile migration has not been applied.",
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

  if (patientProfilesSupportPhotoPath && params.photoPath !== undefined) {
    updatePayload.photo_path = params.photoPath;
  }

  const selectColumns = patientProfilesSupportPhotoPath
    ? "user_id, consent_to_ai, consent_to_data_processing, date_of_birth, gender, gender_self_describe, phone_number, photo_path, created_at, updated_at"
    : "user_id, consent_to_ai, consent_to_data_processing, date_of_birth, gender, gender_self_describe, phone_number, created_at, updated_at";
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("patient_profiles")
        .upsert(updatePayload, {
          onConflict: "user_id",
        })
        .select(selectColumns)
        .single<PatientProfileRecord>())(),
    8000,
  );

  if (error) {
    if (isMissingPatientProfilePhotoColumnError(error)) {
      patientProfilesSupportPhotoPath = false;
      return upsertPatientConsultationProfile(params);
    }

    if (isMissingPatientConsultationProfileColumnError(error)) {
      patientProfilesSupportConsultationFields = false;
      throw new Error(
        "Consultation profile fields are not available yet because the latest patient profile migration has not been applied.",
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

  return { ...data, photo_path: data.photo_path ?? null };
}

export function getPatientFullNameFromUser(
  user: Pick<User, "user_metadata">,
): string | null {
  return typeof user.user_metadata?.full_name === "string"
    ? user.user_metadata.full_name
    : null;
}

export function getPatientConsultationProfileStatus(params: {
  fullName: string | null;
  profile: PatientProfileRecord | null;
}): {
  complete: boolean;
  missingFields: PatientConsultationMissingField[];
} {
  const missingFields = getPatientConsultationProfileMissingFields({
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

export function getPatientOnboardingStatus(params: {
  fullName: string | null;
  profile: PatientProfileRecord | null;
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

export async function updatePatientUserMetadata(params: {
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
        role: "patient",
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
