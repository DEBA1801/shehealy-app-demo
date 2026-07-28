import { revalidateTag } from "next/cache";
import { cache } from "react";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import type { HealerConsultationMode } from "@/src/features/healer/lib/healerConsultationModes";
import { parseHealerEducation, type HealerEducationEntry } from "@/src/features/healer/lib/healerAuth";
import { createHealerProfilePhotoProxyUrl } from "@/src/shared/lib/healerPhotos";
import { ensureRecurringAvailabilitySlots } from "@/src/shared/lib/healerRecurringAvailability";
import {
  getHealerRecurringAvailabilityRule,
  type HealerRecurringAvailabilityRule,
} from "@/src/shared/lib/healerRecurringAvailabilityCore";
import {
  formatHealerDisplayName,
  normalizeHealerSalutation,
  type HealerSalutation,
} from "@/src/shared/lib/healerName";
import {
  formatHealerSpecialization,
  type HealerSpecialization,
} from "@/src/shared/lib/healerSpecialization";
import {
  getBookableSlotWindow,
  isWithinBookableSlotWindow,
} from "@/src/shared/lib/healerSlotWindow";
import { expirePendingPaymentHolds } from "@/src/shared/lib/payments/appointmentPayments";

export { createHealerProfilePhotoProxyUrl } from "@/src/shared/lib/healerPhotos";

export type HealerLanguage = string;
export type { HealerConsultationMode } from "@/src/features/healer/lib/healerConsultationModes";
export type { HealerEducationEntry } from "@/src/features/healer/lib/healerAuth";

export type HealerSlotRecord = {
  id: string;
  label: string;
  startsAt: string;
  endsAt: string;
  mode: HealerConsultationMode;
  locationLabel: string | null;
  meetingProvider: string | null;
};

export type HealerRecord = {
  id: string;
  userId: string;
  name: string;
  slug: string;
  photoUrl: string | null;
  title: string;
  specialization: HealerSpecialization | null;
  expertise: string;
  focusAreas: string[];
  experienceYears: number;
  languages: HealerLanguage[];
  education: HealerEducationEntry[];
  consultationModes: HealerConsultationMode[];
  availabilityLabel: string;
  nextAvailable: string;
  city: string;
  bio: string;
  credentials: string[];
  careStyle: string[];
  idealFor: string[];
  sessionOverview: string;
  slots: HealerSlotRecord[];
  feeAmount: number | null;
  feeCurrency: string | null;
  recurringAvailabilityRule?: HealerRecurringAvailabilityRule | null;
};

export type HealerAppointmentDetailRecord = {
  userId: string;
  slug: string;
  photoUrl: string | null;
  name: string;
  title: string;
  specialization: HealerSpecialization | null;
  expertise: string;
  experienceYears: number;
  languages: HealerLanguage[];
  education: HealerEducationEntry[];
  consultationModes: HealerConsultationMode[];
  city: string;
  bio: string;
  feeAmount: number | null;
  feeCurrency: string | null;
};

type HealerProfileRecord = {
  user_id: string;
  slug: string;
  photo_path: string | null;
  salutation: HealerSalutation;
  specialization: HealerSpecialization | null;
  license_number: string | null;
  years_experience: number | null;
  bio: string | null;
  languages: string[] | null;
  education: HealerEducationEntry[] | null;
  consultation_modes: HealerConsultationMode[] | null;
  is_accepting_healies: boolean | null;
  fee_amount: number | null;
  fee_currency: string | null;
};

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

type SlotRecord = {
  id: string;
  healer_user_id: string;
  starts_at: string;
  ends_at: string;
  mode: HealerConsultationMode;
  status: string | null;
  location_label: string | null;
  meeting_provider: string | null;
};

type ListHealersOptions = {
  limit?: number;
};

const CONSULTATION_SLOT_DURATION_MINUTES = 60;
const HEALER_SLOT_QUERY_PAGE_SIZE = 1000;

type HealerSpecializationAssignmentRecord = {
  healer_user_id: string;
  specialization_id: number;
  is_primary: boolean | null;
};

type MedicalSpecializationRecord = {
  id: number;
  name: string;
  code: string | null;
  is_active: boolean | null;
};

type HealerContent = {
  specialization: string;
  focusAreas: string[];
  city: string;
  credentials: string[];
  careStyle: string[];
  idealFor: string[];
  sessionOverview: string;
  title?: string;
};

const FALLBACK_HEALER_CONTENT: Record<string, HealerContent> = {
  "ananya-sen": {
    title: "Consultant Psychiatrist",
    specialization: "Emotional health and anxiety support",
    focusAreas: ["Anxiety", "Burnout", "Mood support", "Work stress"],
    city: "Kolkata",
    credentials: [
      "Women-focused emotional health practice",
      "Structured out-of-session support for stress and overwhelm",
    ],
    careStyle: ["Structured", "Calm", "Supportive", "Practical"],
    idealFor: [
      "Anxiety affecting daily routines",
      "Burnout and emotional exhaustion",
      "Healies seeking clear next steps",
    ],
    sessionOverview:
      "Sessions with Dr. Sen are a good fit when someone wants a grounded conversation that still leads toward practical next actions.",
  },
  "meera-iyer": {
    title: "Clinical Psychologist",
    specialization: "Therapy-led support for life transitions",
    focusAreas: ["Postpartum stress", "Relationship strain", "Identity shifts"],
    city: "Bengaluru",
    credentials: [
      "Therapy-focused care for life transitions",
      "Support for motherhood, self-worth, and emotional regulation",
    ],
    careStyle: ["Reflective", "Therapy-led", "Gentle", "Healie"],
    idealFor: [
      "Postpartum emotional shifts",
      "Relationship and identity changes",
      "Healies wanting deeper reflective support",
    ],
    sessionOverview:
      "Dr. Iyer tends to work well for women who want space to process life changes with warmth, depth, and emotional clarity.",
  },
  "rhea-kapoor": {
    title: "Women’s Mental Health Specialist",
    specialization: "High-intensity emotional distress follow-up",
    focusAreas: [
      "Panic",
      "Sleep disruption",
      "Persistent sadness",
      "Escalation support",
    ],
    city: "Delhi",
    credentials: [
      "Crisis-sensitive women’s mental health support",
      "Higher-acuity emotional follow-up care",
    ],
    careStyle: [
      "Direct",
      "Stabilizing",
      "Urgent-support oriented",
      "Compassionate",
    ],
    idealFor: [
      "Elevated Eiva concern signals",
      "Sleep disruption and panic symptoms",
      "When faster follow-up feels important",
    ],
    sessionOverview:
      "Dr. Kapoor is best when the next step needs to feel both compassionate and clinically steady after a difficult assessment or escalating conversation.",
  },
};

const HEALER_DIRECTORY_CACHE_TAG = "healer-directory";
let healerDirectoryProfilesSupportSalutation = true;
let healerDirectoryProfilesSupportSpecialization = true;

type LoadHealerSlotsOptions = {
  refreshAvailability?: boolean;
  normalizeLegacySlots?: boolean;
  limitPerHealer?: number;
};

function isMissingHealerPhotoColumnError(
  error: { message?: string } | null | undefined,
): boolean {
  const message = error?.message?.toLowerCase() ?? "";

  return (
    message.includes("photo_path") &&
    (message.includes("column") || message.includes("schema cache"))
  );
}

function isMissingHealerSalutationColumnError(
  error: { message?: string } | null | undefined,
): boolean {
  const message = error?.message?.toLowerCase() ?? "";

  return (
    message.includes("salutation") &&
    (message.includes("column") || message.includes("schema cache"))
  );
}

function isMissingHealerSpecializationColumnError(
  error: { message?: string } | null | undefined,
): boolean {
  const message = error?.message?.toLowerCase() ?? "";

  return (
    message.includes("specialization") &&
    (message.includes("column") || message.includes("schema cache"))
  );
}

function getHealerProfileSelectColumns(includePhotoPath: boolean): string {
  return [
    "user_id",
    "slug",
    ...(includePhotoPath ? ["photo_path"] : []),
    ...(healerDirectoryProfilesSupportSalutation ? ["salutation"] : []),
    ...(healerDirectoryProfilesSupportSpecialization ? ["specialization"] : []),
    "license_number",
    "years_experience",
    "bio",
    "languages",
    "education",
    "consultation_modes",
    "is_accepting_healies",
    "fee_amount",
    "fee_currency",
  ].join(", ");
}

function normalizeHealerProfileRecord(
  profile: HealerProfileRecord,
): HealerProfileRecord {
  return {
    ...profile,
    salutation: normalizeHealerSalutation(profile.salutation),
    specialization: formatHealerSpecialization(profile.specialization),
  };
}

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Time unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatSlotLabel(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return formatDateTime(startsAt);
  }

  const startLabel = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(start);
  const endLabel = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(end);

  return `${startLabel} - ${endLabel}`;
}

function getSlotDurationMinutes(
  slot: Pick<SlotRecord, "starts_at" | "ends_at">,
): number | null {
  const startsAtMs = Date.parse(slot.starts_at);
  const endsAtMs = Date.parse(slot.ends_at);

  if (
    !Number.isFinite(startsAtMs) ||
    !Number.isFinite(endsAtMs) ||
    endsAtMs <= startsAtMs
  ) {
    return null;
  }

  return Math.round((endsAtMs - startsAtMs) / 60_000);
}

function addMinutesToIso(isoString: string, minutes: number): string {
  return new Date(
    new Date(isoString).getTime() + minutes * 60_000,
  ).toISOString();
}

export async function normalizeLegacyAvailableSlots(
  slots: SlotRecord[],
): Promise<{ slots: SlotRecord[]; didNormalize: boolean }> {
  const legacySlots = slots.filter((slot) => {
    if (slot.status !== "available") {
      return false;
    }

    const durationMinutes = getSlotDurationMinutes(slot);
    return (
      durationMinutes !== null &&
      durationMinutes > CONSULTATION_SLOT_DURATION_MINUTES &&
      durationMinutes % CONSULTATION_SLOT_DURATION_MINUTES === 0
    );
  });

  if (legacySlots.length === 0) {
    return { slots, didNormalize: false };
  }

  const normalizedSlots = [...slots];

  for (const legacySlot of legacySlots) {
    const durationMinutes = getSlotDurationMinutes(legacySlot);

    if (!durationMinutes) {
      continue;
    }

    const replacementPayload: Array<{
      healer_user_id: string;
      starts_at: string;
      ends_at: string;
      mode: HealerConsultationMode;
      status: string | null;
      location_label: string | null;
      meeting_provider: string | null;
      metadata: Record<string, never>;
    }> = [];

    let slotStart = legacySlot.starts_at;

    while (
      Date.parse(
        addMinutesToIso(slotStart, CONSULTATION_SLOT_DURATION_MINUTES),
      ) <= Date.parse(legacySlot.ends_at)
    ) {
      const slotEnd = addMinutesToIso(
        slotStart,
        CONSULTATION_SLOT_DURATION_MINUTES,
      );
      replacementPayload.push({
        healer_user_id: legacySlot.healer_user_id,
        starts_at: slotStart,
        ends_at: slotEnd,
        mode: legacySlot.mode,
        status: legacySlot.status,
        location_label: legacySlot.location_label,
        meeting_provider: legacySlot.meeting_provider,
        metadata: {},
      });
      slotStart = slotEnd;
    }

    if (replacementPayload.length === 0) {
      continue;
    }

    const { error: deleteError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("healer_availability_slots")
          .delete()
          .eq("id", legacySlot.id)
          .eq("healer_user_id", legacySlot.healer_user_id))(),
      8000,
    );

    if (deleteError) {
      continue;
    }

    const { data: insertedSlots, error: insertError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("healer_availability_slots")
          .insert(replacementPayload)
          .select(
            "id, healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
          ))(),
      8000,
    );

    if (insertError) {
      continue;
    }

    const withoutLegacy = normalizedSlots.filter(
      (slot) => slot.id !== legacySlot.id,
    );
    withoutLegacy.push(...((insertedSlots ?? []) as SlotRecord[]));
    normalizedSlots.splice(0, normalizedSlots.length, ...withoutLegacy);
  }

  normalizedSlots.sort((left, right) =>
    left.starts_at.localeCompare(right.starts_at),
  );
  // NOTE: revalidateTag was removed from here because this function runs inside
  // unstable_cache callbacks. Callers invalidate the cache outside the cached boundary.
  return { slots: normalizedSlots, didNormalize: true };
}

function formatModeLabel(mode: HealerConsultationMode): string {
  switch (mode) {
    case "voice":
      return "Voice";
    case "video":
      return "Video";
    case "chat":
      return "Chat";
    case "in_person":
      return "In person";
    default:
      return mode;
  }
}

async function loadHealerProfiles(
  options: ListHealersOptions = {},
): Promise<HealerProfileRecord[]> {
  const query = supabaseServer
    .from("healer_profiles")
    .select(getHealerProfileSelectColumns(true))
    .eq("verification_status", "verified")
    .eq("is_accepting_healies", true)
    .order("created_at", { ascending: false });

  const { data, error } = await withTimeout(
    (async () =>
      options.limit && options.limit > 0 ? query.limit(options.limit) : query)(),
    8000,
  );

  if (error) {
    if (isMissingHealerSalutationColumnError(error)) {
      healerDirectoryProfilesSupportSalutation = false;
      return loadHealerProfiles(options);
    }

    if (isMissingHealerSpecializationColumnError(error)) {
      healerDirectoryProfilesSupportSpecialization = false;
      return loadHealerProfiles(options);
    }

    if (isMissingHealerPhotoColumnError(error)) {
      const fallbackQuery = supabaseServer
        .from("healer_profiles")
        .select(getHealerProfileSelectColumns(false))
        .eq("verification_status", "verified")
        .eq("is_accepting_healies", true)
        .order("created_at", { ascending: false });

      const fallbackResponse = await withTimeout(
        (async () =>
          options.limit && options.limit > 0
            ? fallbackQuery.limit(options.limit)
            : fallbackQuery)(),
        8000,
      );

      if (fallbackResponse.error) {
        if (isMissingHealerSalutationColumnError(fallbackResponse.error)) {
          healerDirectoryProfilesSupportSalutation = false;
          return loadHealerProfiles(options);
        }

        if (isMissingHealerSpecializationColumnError(fallbackResponse.error)) {
          healerDirectoryProfilesSupportSpecialization = false;
          return loadHealerProfiles(options);
        }

        throw new Error(
          fallbackResponse.error.message || "Failed to load healer profiles.",
        );
      }

      return (
        (fallbackResponse.data ?? []) as unknown as Omit<
          HealerProfileRecord,
          "photo_path"
        >[]
      ).map((entry) => ({
        ...entry,
        photo_path: null,
      })).map(normalizeHealerProfileRecord);
    }

    throw new Error(error.message || "Failed to load healer profiles.");
  }

  return ((data ?? []) as unknown as HealerProfileRecord[]).map(
    normalizeHealerProfileRecord,
  );
}

async function loadHealerProfileById(
  healerId: string,
): Promise<HealerProfileRecord | null> {
  const { data: profileBySlug, error: slugError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .select(getHealerProfileSelectColumns(true))
        .eq("verification_status", "verified")
        .eq("is_accepting_healies", true)
        .eq("slug", healerId)
        .maybeSingle<HealerProfileRecord>())(),
    8000,
  );

  if (slugError) {
    if (isMissingHealerSalutationColumnError(slugError)) {
      healerDirectoryProfilesSupportSalutation = false;
      return loadHealerProfileById(healerId);
    }

    if (isMissingHealerSpecializationColumnError(slugError)) {
      healerDirectoryProfilesSupportSpecialization = false;
      return loadHealerProfileById(healerId);
    }

    if (isMissingHealerPhotoColumnError(slugError)) {
      const fallbackBySlug = await withTimeout(
        (async () =>
          supabaseServer
            .from("healer_profiles")
            .select(getHealerProfileSelectColumns(false))
            .eq("verification_status", "verified")
            .eq("is_accepting_healies", true)
            .eq("slug", healerId)
            .maybeSingle<Omit<HealerProfileRecord, "photo_path">>())(),
        8000,
      );

      if (fallbackBySlug.error) {
        if (isMissingHealerSalutationColumnError(fallbackBySlug.error)) {
          healerDirectoryProfilesSupportSalutation = false;
          return loadHealerProfileById(healerId);
        }

        if (isMissingHealerSpecializationColumnError(fallbackBySlug.error)) {
          healerDirectoryProfilesSupportSpecialization = false;
          return loadHealerProfileById(healerId);
        }

        throw new Error(
          fallbackBySlug.error.message || "Failed to load the healer profile.",
        );
      }

      if (fallbackBySlug.data) {
        return normalizeHealerProfileRecord({
          ...fallbackBySlug.data,
          photo_path: null,
        });
      }
    } else {
      throw new Error(
        slugError.message || "Failed to load the healer profile.",
      );
    }
  }

  if (profileBySlug) {
    return normalizeHealerProfileRecord(profileBySlug);
  }

  const { data: profileByUserId, error: userIdError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .select(getHealerProfileSelectColumns(true))
        .eq("verification_status", "verified")
        .eq("is_accepting_healies", true)
        .eq("user_id", healerId)
        .maybeSingle<HealerProfileRecord>())(),
    8000,
  );

  if (userIdError) {
    if (isMissingHealerSalutationColumnError(userIdError)) {
      healerDirectoryProfilesSupportSalutation = false;
      return loadHealerProfileById(healerId);
    }

    if (isMissingHealerSpecializationColumnError(userIdError)) {
      healerDirectoryProfilesSupportSpecialization = false;
      return loadHealerProfileById(healerId);
    }

    if (isMissingHealerPhotoColumnError(userIdError)) {
      const fallbackByUserId = await withTimeout(
        (async () =>
          supabaseServer
            .from("healer_profiles")
            .select(getHealerProfileSelectColumns(false))
            .eq("verification_status", "verified")
            .eq("is_accepting_healies", true)
            .eq("user_id", healerId)
            .maybeSingle<Omit<HealerProfileRecord, "photo_path">>())(),
        8000,
      );

      if (fallbackByUserId.error) {
        if (isMissingHealerSalutationColumnError(fallbackByUserId.error)) {
          healerDirectoryProfilesSupportSalutation = false;
          return loadHealerProfileById(healerId);
        }

        if (isMissingHealerSpecializationColumnError(fallbackByUserId.error)) {
          healerDirectoryProfilesSupportSpecialization = false;
          return loadHealerProfileById(healerId);
        }

        throw new Error(
          fallbackByUserId.error.message ||
            "Failed to load the healer profile.",
        );
      }

      return fallbackByUserId.data
        ? normalizeHealerProfileRecord({
            ...fallbackByUserId.data,
            photo_path: null,
          })
        : null;
    }

    throw new Error(
      userIdError.message || "Failed to load the healer profile.",
    );
  }

  if (profileByUserId) {
    return normalizeHealerProfileRecord(profileByUserId);
  }

  // 3. Fallback: Query by 6-character user_id suffix (old slug format)
  // E.g., dr-devesh-rawat-10cfa3 -> extract "10cfa3"
  const suffixMatch = healerId.match(/-([a-f0-9]{6})$/i);
  if (suffixMatch) {
    const suffix = suffixMatch[1].toLowerCase();
    const uuidMin = `${suffix}00-0000-0000-0000-000000000000`;
    const uuidMax = `${suffix}ff-ffff-ffff-ffff-ffffffffffff`;

    const { data: profilesBySuffix, error: suffixError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("healer_profiles")
          .select(getHealerProfileSelectColumns(true))
          .eq("verification_status", "verified")
          .eq("is_accepting_healies", true)
          .gte("user_id", uuidMin)
          .lte("user_id", uuidMax))(),
      8000,
    );

    const profiles = profilesBySuffix as any[] | null;

    if (suffixError) {
      console.error("Failed to query legacy healer suffix:", suffixError);
    } else if (profiles && profiles.length > 0) {
      // If there's exactly one match, return it
      if (profiles.length === 1) {
        return normalizeHealerProfileRecord(profiles[0] as HealerProfileRecord);
      }
      
      // If there are multiple matches (extremely rare suffix collision), match by base slug
      const basePart = healerId.slice(0, -7); // Remove the "-10cfa3" suffix
      const bestMatch = profiles.find((p: any) => p.slug === basePart || p.slug.startsWith(basePart));
      const chosenProfile = bestMatch || profiles[0];
      
      return normalizeHealerProfileRecord(chosenProfile as HealerProfileRecord);
    }
  }

  return null;
}

async function loadHealerProfileByUserId(
  healerUserId: string,
): Promise<HealerProfileRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .select(getHealerProfileSelectColumns(true))
        .eq("verification_status", "verified")
        .eq("is_accepting_healies", true)
        .eq("user_id", healerUserId)
        .maybeSingle<HealerProfileRecord>())(),
    8000,
  );

  if (error) {
    if (isMissingHealerSalutationColumnError(error)) {
      healerDirectoryProfilesSupportSalutation = false;
      return loadHealerProfileByUserId(healerUserId);
    }

    if (isMissingHealerSpecializationColumnError(error)) {
      healerDirectoryProfilesSupportSpecialization = false;
      return loadHealerProfileByUserId(healerUserId);
    }

    if (isMissingHealerPhotoColumnError(error)) {
      const fallbackByUserId = await withTimeout(
        (async () =>
          supabaseServer
            .from("healer_profiles")
            .select(getHealerProfileSelectColumns(false))
            .eq("verification_status", "verified")
            .eq("is_accepting_healies", true)
            .eq("user_id", healerUserId)
            .maybeSingle<Omit<HealerProfileRecord, "photo_path">>())(),
        8000,
      );

      if (fallbackByUserId.error) {
        if (isMissingHealerSalutationColumnError(fallbackByUserId.error)) {
          healerDirectoryProfilesSupportSalutation = false;
          return loadHealerProfileByUserId(healerUserId);
        }

        if (isMissingHealerSpecializationColumnError(fallbackByUserId.error)) {
          healerDirectoryProfilesSupportSpecialization = false;
          return loadHealerProfileByUserId(healerUserId);
        }

        throw new Error(
          fallbackByUserId.error.message ||
            "Failed to load the healer profile.",
        );
      }

      return fallbackByUserId.data
        ? normalizeHealerProfileRecord({
            ...fallbackByUserId.data,
            photo_path: null,
          })
        : null;
    }

    throw new Error(error.message || "Failed to load the healer profile.");
  }

  return data ? normalizeHealerProfileRecord(data) : null;
}

async function loadProfiles(
  profileIds: string[],
): Promise<Map<string, ProfileRecord>> {
  const uniqueProfileIds = [...new Set(profileIds)];

  if (uniqueProfileIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("profiles")
        .select("id, full_name")
        .in("id", uniqueProfileIds))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load profile records.");
  }

  return new Map(
    ((data ?? []) as ProfileRecord[]).map((entry) => [entry.id, entry]),
  );
}

async function loadHealerSlots(
  healerUserIds: string[],
  options: LoadHealerSlotsOptions = {},
): Promise<Map<string, SlotRecord[]>> {
  const uniqueHealerUserIds = [...new Set(healerUserIds)];

  if (uniqueHealerUserIds.length === 0) {
    return new Map();
  }

  if (options.refreshAvailability) {
    const [expiredPaymentHolds] = await Promise.all([
      expirePendingPaymentHolds(),
      ensureRecurringAvailabilitySlots(uniqueHealerUserIds),
    ]);

    if (expiredPaymentHolds.releasedHealerUserIds.length > 0) {
      invalidateHealerDirectoryCache();
    }
  }

  const slotWindow = getBookableSlotWindow();
  const limitPerHealer = options.limitPerHealer;

  if (limitPerHealer && limitPerHealer > 0) {
    const slotResponses = await Promise.all(
      uniqueHealerUserIds.map(async (healerUserId) => {
        const { data, error } = await withTimeout(
          (async () =>
            supabaseServer
              .from("healer_availability_slots")
              .select(
                "id, healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
              )
              .eq("healer_user_id", healerUserId)
              .eq("status", "available")
              .gte("starts_at", slotWindow.startsAtIso)
              .lte("starts_at", slotWindow.endsAtIso)
              .order("starts_at", { ascending: true })
              .limit(limitPerHealer))(),
          8000,
        );

        if (error) {
          throw new Error(
            error.message || "Failed to load healer availability slots.",
          );
        }

        return [healerUserId, (data ?? []) as SlotRecord[]] as const;
      }),
    );

    return new Map(slotResponses.filter(([, slots]) => slots.length > 0));
  }

  const slots: SlotRecord[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from("healer_availability_slots")
          .select(
            "id, healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
          )
          .in("healer_user_id", uniqueHealerUserIds)
          .eq("status", "available")
          .gte("starts_at", slotWindow.startsAtIso)
          .lte("starts_at", slotWindow.endsAtIso)
          .order("starts_at", { ascending: true })
          .range(offset, offset + HEALER_SLOT_QUERY_PAGE_SIZE - 1))(),
      8000,
    );

    if (error) {
      throw new Error(
        error.message || "Failed to load healer availability slots.",
      );
    }

    const page = (data ?? []) as SlotRecord[];
    slots.push(...page);

    if ((data ?? []).length < HEALER_SLOT_QUERY_PAGE_SIZE) {
      break;
    }

    offset += HEALER_SLOT_QUERY_PAGE_SIZE;
  }

  const normalizedSlots = options.normalizeLegacySlots
    ? (await normalizeLegacyAvailableSlots(slots)).slots
    : slots;
  const grouped = new Map<string, SlotRecord[]>();

  for (const slot of normalizedSlots) {
    if (!isWithinBookableSlotWindow(slot.starts_at, slotWindow)) {
      continue;
    }

    const current = grouped.get(slot.healer_user_id) ?? [];
    current.push(slot);
    grouped.set(slot.healer_user_id, current);
  }

  return grouped;
}

async function loadHealerSpecializations(
  healerUserIds: string[],
): Promise<Map<string, MedicalSpecializationRecord[]>> {
  const uniqueHealerUserIds = [...new Set(healerUserIds)];

  if (uniqueHealerUserIds.length === 0) {
    return new Map();
  }

  const { data: assignmentData, error: assignmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_specialization_assignments")
        .select("healer_user_id, specialization_id, is_primary")
        .in("healer_user_id", uniqueHealerUserIds))(),
    8000,
  );

  if (assignmentError) {
    throw new Error(
      assignmentError.message ||
        "Failed to load healer specialization assignments.",
    );
  }

  const assignments = (assignmentData ??
    []) as HealerSpecializationAssignmentRecord[];
  const specializationIds = [
    ...new Set(assignments.map((entry) => entry.specialization_id)),
  ];

  if (specializationIds.length === 0) {
    return new Map();
  }

  const { data: specializationData, error: specializationError } =
    await withTimeout(
      (async () =>
        supabaseServer
          .from("medical_specializations")
          .select("id, name, code, is_active")
          .in("id", specializationIds)
          .eq("is_active", true))(),
      8000,
    );

  if (specializationError) {
    throw new Error(
      specializationError.message || "Failed to load medical specializations.",
    );
  }

  const specializationsById = new Map(
    ((specializationData ?? []) as MedicalSpecializationRecord[]).map(
      (entry) => [entry.id, entry],
    ),
  );

  const grouped = new Map<string, MedicalSpecializationRecord[]>();
  const assignmentsByHealerId = new Map<
    string,
    HealerSpecializationAssignmentRecord[]
  >();

  for (const assignment of assignments) {
    const current = assignmentsByHealerId.get(assignment.healer_user_id) ?? [];
    current.push(assignment);
    assignmentsByHealerId.set(assignment.healer_user_id, current);
  }

  for (const healerUserId of uniqueHealerUserIds) {
    const healerAssignments = (
      assignmentsByHealerId.get(healerUserId) ?? []
    ).sort(
      (left, right) =>
        Number(Boolean(right.is_primary)) - Number(Boolean(left.is_primary)),
    );

    const seen = new Set<number>();
    const healerSpecializations: MedicalSpecializationRecord[] = [];

    for (const assignment of healerAssignments) {
      if (seen.has(assignment.specialization_id)) {
        continue;
      }

      const specialization = specializationsById.get(
        assignment.specialization_id,
      );

      if (!specialization) {
        continue;
      }

      seen.add(assignment.specialization_id);
      healerSpecializations.push(specialization);
    }

    if (healerSpecializations.length > 0) {
      grouped.set(healerUserId, healerSpecializations);
    }
  }

  return grouped;
}

async function hydrateHealerRecords(
  healerProfiles: HealerProfileRecord[],
  options?: {
    refreshAvailability?: boolean;
    normalizeLegacySlots?: boolean;
    limitPerHealer?: number;
  },
): Promise<HealerRecord[]> {
  const healerUserIds = healerProfiles.map((entry) => entry.user_id);
  const [profilesById, slotsByHealerId, specializationsByHealerId] =
    await Promise.all([
      loadProfiles(healerUserIds),
      loadHealerSlots(healerUserIds, options),
      loadHealerSpecializations(healerUserIds),
    ]);

  return Promise.all(
    healerProfiles.map((entry) =>
      buildHealerRecord(
        entry,
        profilesById.get(entry.user_id),
        slotsByHealerId.get(entry.user_id) ?? [],
        specializationsByHealerId.get(entry.user_id) ?? [],
      ),
    ),
  );
}

export function invalidateHealerDirectoryCache(): void {
  revalidateTag(HEALER_DIRECTORY_CACHE_TAG, "max");
}

async function buildHealerDirectory(
  options: ListHealersOptions = {},
): Promise<HealerRecord[]> {
  const healerProfiles = await loadHealerProfiles(options);
  return hydrateHealerRecords(healerProfiles, { limitPerHealer: 1 });
}

async function buildHealerById(
  healerId: string,
  options?: {
    refreshAvailability?: boolean;
    normalizeLegacySlots?: boolean;
  },
): Promise<HealerRecord | null> {
  const healerProfile = await loadHealerProfileById(healerId);

  if (!healerProfile) {
    return null;
  }

  const [[healer], recurringAvailabilityRule] = await Promise.all([
    hydrateHealerRecords([healerProfile], options),
    getHealerRecurringAvailabilityRule(healerProfile.user_id),
  ]);

  return healer
    ? {
        ...healer,
        recurringAvailabilityRule,
      }
    : null;
}

async function buildHealerRecord(
  profile: HealerProfileRecord,
  person: ProfileRecord | undefined,
  slots: SlotRecord[],
  specializations: MedicalSpecializationRecord[],
): Promise<HealerRecord> {
  const content = FALLBACK_HEALER_CONTENT[profile.slug] ?? {
    specialization: "Verified SheHealy healer",
    focusAreas: ["Emotional support"],
    city: "Online",
    credentials: ["Verified healer on SheHealy"],
    careStyle: ["Supportive"],
    idealFor: ["Healies looking for guided follow-up care"],
    sessionOverview:
      "This healer profile is available for consultation and follow-up care through SheHealy.",
  };

  const specializationNames = specializations
    .map((entry) => entry.name.trim())
    .filter(Boolean);
  const expertise = specializationNames[0] ?? content.specialization;
  const focusAreas =
    specializationNames.length > 0 ? specializationNames : content.focusAreas;

  const mappedSlots = slots.map<HealerSlotRecord>((slot) => ({
    id: slot.id,
    label: formatSlotLabel(slot.starts_at, slot.ends_at),
    startsAt: slot.starts_at,
    endsAt: slot.ends_at,
    mode: slot.mode,
    locationLabel: slot.location_label,
    meetingProvider: slot.meeting_provider,
  }));

  const firstSlot = mappedSlots[0];
  const photoUrl = createHealerProfilePhotoProxyUrl(
    profile.slug,
    profile.photo_path,
  );

  return {
    id: profile.slug,
    userId: profile.user_id,
    name: formatHealerDisplayName(person?.full_name, profile.slug, profile.salutation),
    slug: profile.slug,
    photoUrl,
    title: content.title ?? "SheHealy healer",
    specialization: formatHealerSpecialization(profile.specialization),
    expertise,
    focusAreas,
    experienceYears: profile.years_experience ?? 0,
    languages: profile.languages ?? [],
    education: parseHealerEducation(profile.education),
    consultationModes: profile.consultation_modes ?? [],
    availabilityLabel: firstSlot
      ? "Accepting bookings"
      : "No open slots right now",
    nextAvailable: firstSlot ? firstSlot.label : "No open slots right now",
    city: content.city,
    bio: profile.bio?.trim() || "No bio available yet.",
    credentials: [
      ...(profile.license_number ? [`License: ${profile.license_number}`] : []),
      ...content.credentials,
    ],
    careStyle: content.careStyle,
    idealFor: content.idealFor,
    sessionOverview: content.sessionOverview,
    slots: mappedSlots,
    feeAmount: profile.fee_amount,
    feeCurrency: profile.fee_currency,
  };
}

export async function listHealers(
  options: ListHealersOptions = {},
): Promise<HealerRecord[]> {
  return buildHealerDirectory(options);
}

export const getHealerById = cache(async function getHealerById(
  healerId: string,
): Promise<HealerRecord | null> {
  return buildHealerById(healerId, {
    refreshAvailability: true,
    normalizeLegacySlots: true,
  });
});

export async function getVerifiedHealerProfilePhotoPath(
  healerId: string,
): Promise<string | null> {
  const healerProfile = await loadHealerProfileById(healerId);

  return healerProfile?.photo_path ?? null;
}

export async function getHealerProfilePhotoPathBySlug(
  healerId: string,
): Promise<string | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .select("photo_path")
        .eq("slug", healerId)
        .maybeSingle<{ photo_path: string | null }>())(),
    8000,
  );

  if (error) {
    console.error("Failed to load healer profile photo path:", error);
    return null;
  }

  return data?.photo_path ?? null;
}


export async function getHealerAppointmentDetailByUserId(
  healerUserId: string,
): Promise<HealerAppointmentDetailRecord | null> {
  const healerProfile = await loadHealerProfileByUserId(healerUserId);

  if (!healerProfile) {
    return null;
  }

  const [profilesById, specializationsByHealerId] = await Promise.all([
    loadProfiles([healerProfile.user_id]),
    loadHealerSpecializations([healerProfile.user_id]),
  ]);
  const content = FALLBACK_HEALER_CONTENT[healerProfile.slug] ?? {
    specialization: "Verified SheHealy healer",
    focusAreas: ["Emotional support"],
    city: "Online",
    credentials: ["Verified healer on SheHealy"],
    careStyle: ["Supportive"],
    idealFor: ["Healies looking for guided follow-up care"],
    sessionOverview:
      "This healer profile is available for consultation and follow-up care through SheHealy.",
  };
  const specializationNames = (
    specializationsByHealerId.get(healerProfile.user_id) ?? []
  )
    .map((entry) => entry.name.trim())
    .filter(Boolean);

  return {
    userId: healerProfile.user_id,
    slug: healerProfile.slug,
    photoUrl: createHealerProfilePhotoProxyUrl(
      healerProfile.slug,
      healerProfile.photo_path,
    ),
    name: formatHealerDisplayName(
      profilesById.get(healerProfile.user_id)?.full_name,
      healerProfile.slug,
      healerProfile.salutation,
    ),
    title: content.title ?? "SheHealy healer",
    specialization: formatHealerSpecialization(healerProfile.specialization),
    expertise: specializationNames[0] ?? content.specialization,
    experienceYears: healerProfile.years_experience ?? 0,
    languages: healerProfile.languages ?? [],
    education: parseHealerEducation(healerProfile.education),
    consultationModes: healerProfile.consultation_modes ?? [],
    city: content.city,
    bio: healerProfile.bio?.trim() || "No bio available yet.",
    feeAmount: healerProfile.fee_amount,
    feeCurrency: healerProfile.fee_currency,
  };
}

export function getHealerSlotById(
  healer: HealerRecord,
  slotId: string,
): HealerSlotRecord | null {
  return healer.slots.find((slot) => slot.id === slotId) ?? null;
}

export function formatHealerMode(mode: HealerConsultationMode): string {
  return formatModeLabel(mode);
}
