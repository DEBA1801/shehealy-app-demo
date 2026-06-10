import { revalidateTag, unstable_cache } from "next/cache";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import type { DoctorConsultationMode } from "@/src/features/doctor/lib/doctorConsultationModes";
import { createDoctorProfilePhotoProxyUrl } from "@/src/shared/lib/doctorPhotos";
import { ensureRecurringAvailabilitySlots } from "@/src/shared/lib/doctorRecurringAvailability";
import { formatDoctorDisplayName } from "@/src/shared/lib/doctorName";
import {
  getBookableSlotWindow,
  isWithinBookableSlotWindow,
} from "@/src/shared/lib/doctorSlotWindow";
import { expirePendingPaymentHolds } from "@/src/shared/lib/payments/appointmentPayments";

export { createDoctorProfilePhotoProxyUrl } from "@/src/shared/lib/doctorPhotos";

export type DoctorLanguage = string;
export type { DoctorConsultationMode } from "@/src/features/doctor/lib/doctorConsultationModes";

export type DoctorSlotRecord = {
  id: string;
  label: string;
  startsAt: string;
  endsAt: string;
  mode: DoctorConsultationMode;
  locationLabel: string | null;
  meetingProvider: string | null;
};

export type DoctorRecord = {
  id: string;
  userId: string;
  name: string;
  slug: string;
  photoUrl: string | null;
  title: string;
  specialization: string;
  focusAreas: string[];
  experienceYears: number;
  languages: DoctorLanguage[];
  consultationModes: DoctorConsultationMode[];
  availabilityLabel: string;
  nextAvailable: string;
  city: string;
  bio: string;
  credentials: string[];
  careStyle: string[];
  idealFor: string[];
  sessionOverview: string;
  slots: DoctorSlotRecord[];
  feeAmount: number | null;
  feeCurrency: string | null;
};

export type DoctorAppointmentDetailRecord = {
  userId: string;
  slug: string;
  name: string;
  title: string;
  specialization: string;
  experienceYears: number;
  languages: DoctorLanguage[];
  consultationModes: DoctorConsultationMode[];
  city: string;
  bio: string;
  feeAmount: number | null;
  feeCurrency: string | null;
};

type DoctorProfileRecord = {
  user_id: string;
  slug: string;
  photo_path: string | null;
  license_number: string | null;
  years_experience: number | null;
  bio: string | null;
  languages: string[] | null;
  consultation_modes: DoctorConsultationMode[] | null;
  is_accepting_patients: boolean | null;
  fee_amount: number | null;
  fee_currency: string | null;
};

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

type SlotRecord = {
  id: string;
  doctor_user_id: string;
  starts_at: string;
  ends_at: string;
  mode: DoctorConsultationMode;
  status: string | null;
  location_label: string | null;
  meeting_provider: string | null;
};

const CONSULTATION_SLOT_DURATION_MINUTES = 60;

type DoctorSpecializationAssignmentRecord = {
  doctor_user_id: string;
  specialization_id: number;
  is_primary: boolean | null;
};

type MedicalSpecializationRecord = {
  id: number;
  name: string;
  code: string | null;
  is_active: boolean | null;
};

type DoctorContent = {
  specialization: string;
  focusAreas: string[];
  city: string;
  credentials: string[];
  careStyle: string[];
  idealFor: string[];
  sessionOverview: string;
  title?: string;
};

const FALLBACK_DOCTOR_CONTENT: Record<string, DoctorContent> = {
  "ananya-sen": {
    title: "Consultant Psychiatrist",
    specialization: "Emotional health and anxiety support",
    focusAreas: ["Anxiety", "Burnout", "Mood support", "Work stress"],
    city: "Kolkata",
    credentials: [
      "Women-focused emotional health practice",
      "Structured outpatient support for stress and overwhelm",
    ],
    careStyle: ["Structured", "Calm", "Supportive", "Practical"],
    idealFor: [
      "Anxiety affecting daily routines",
      "Burnout and emotional exhaustion",
      "Patients seeking clear next steps",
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
    careStyle: ["Reflective", "Therapy-led", "Gentle", "Patient"],
    idealFor: [
      "Postpartum emotional shifts",
      "Relationship and identity changes",
      "Patients wanting deeper reflective support",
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

const DOCTOR_DIRECTORY_CACHE_TAG = "doctor-directory";
const DOCTOR_DIRECTORY_REVALIDATE_SECONDS = 60;

type LoadDoctorSlotsOptions = {
  refreshAvailability?: boolean;
  normalizeLegacySlots?: boolean;
};

function isMissingDoctorPhotoColumnError(
  error: { message?: string } | null | undefined,
): boolean {
  const message = error?.message?.toLowerCase() ?? "";

  return (
    message.includes("photo_path") &&
    (message.includes("column") || message.includes("schema cache"))
  );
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
      doctor_user_id: string;
      starts_at: string;
      ends_at: string;
      mode: DoctorConsultationMode;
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
        doctor_user_id: legacySlot.doctor_user_id,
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
          .from("doctor_availability_slots")
          .delete()
          .eq("id", legacySlot.id)
          .eq("doctor_user_id", legacySlot.doctor_user_id))(),
      8000,
    );

    if (deleteError) {
      continue;
    }

    const { data: insertedSlots, error: insertError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("doctor_availability_slots")
          .insert(replacementPayload)
          .select(
            "id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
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

function formatModeLabel(mode: DoctorConsultationMode): string {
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

async function loadDoctorProfiles(): Promise<DoctorProfileRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .select(
          "user_id, slug, photo_path, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency",
        )
        .eq("verification_status", "verified")
        .eq("is_accepting_patients", true)
        .order("years_experience", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isMissingDoctorPhotoColumnError(error)) {
      const fallbackResponse = await withTimeout(
        (async () =>
          supabaseServer
            .from("doctor_profiles")
            .select(
              "user_id, slug, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency",
            )
            .eq("verification_status", "verified")
            .eq("is_accepting_patients", true)
            .order("years_experience", { ascending: false }))(),
        8000,
      );

      if (fallbackResponse.error) {
        throw new Error(
          fallbackResponse.error.message || "Failed to load doctor profiles.",
        );
      }

      return (
        (fallbackResponse.data ?? []) as Omit<
          DoctorProfileRecord,
          "photo_path"
        >[]
      ).map((entry) => ({
        ...entry,
        photo_path: null,
      }));
    }

    throw new Error(error.message || "Failed to load doctor profiles.");
  }

  return (data ?? []) as DoctorProfileRecord[];
}

async function loadDoctorProfileById(
  doctorId: string,
): Promise<DoctorProfileRecord | null> {
  const { data: profileBySlug, error: slugError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .select(
          "user_id, slug, photo_path, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency",
        )
        .eq("verification_status", "verified")
        .eq("is_accepting_patients", true)
        .eq("slug", doctorId)
        .maybeSingle<DoctorProfileRecord>())(),
    8000,
  );

  if (slugError) {
    if (isMissingDoctorPhotoColumnError(slugError)) {
      const fallbackBySlug = await withTimeout(
        (async () =>
          supabaseServer
            .from("doctor_profiles")
            .select(
              "user_id, slug, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency",
            )
            .eq("verification_status", "verified")
            .eq("is_accepting_patients", true)
            .eq("slug", doctorId)
            .maybeSingle<Omit<DoctorProfileRecord, "photo_path">>())(),
        8000,
      );

      if (fallbackBySlug.error) {
        throw new Error(
          fallbackBySlug.error.message || "Failed to load the doctor profile.",
        );
      }

      if (fallbackBySlug.data) {
        return {
          ...fallbackBySlug.data,
          photo_path: null,
        };
      }
    } else {
      throw new Error(
        slugError.message || "Failed to load the doctor profile.",
      );
    }
  }

  if (profileBySlug) {
    return profileBySlug;
  }

  const { data: profileByUserId, error: userIdError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .select(
          "user_id, slug, photo_path, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency",
        )
        .eq("verification_status", "verified")
        .eq("is_accepting_patients", true)
        .eq("user_id", doctorId)
        .maybeSingle<DoctorProfileRecord>())(),
    8000,
  );

  if (userIdError) {
    if (isMissingDoctorPhotoColumnError(userIdError)) {
      const fallbackByUserId = await withTimeout(
        (async () =>
          supabaseServer
            .from("doctor_profiles")
            .select(
              "user_id, slug, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency",
            )
            .eq("verification_status", "verified")
            .eq("is_accepting_patients", true)
            .eq("user_id", doctorId)
            .maybeSingle<Omit<DoctorProfileRecord, "photo_path">>())(),
        8000,
      );

      if (fallbackByUserId.error) {
        throw new Error(
          fallbackByUserId.error.message ||
            "Failed to load the doctor profile.",
        );
      }

      return fallbackByUserId.data
        ? {
            ...fallbackByUserId.data,
            photo_path: null,
          }
        : null;
    }

    throw new Error(
      userIdError.message || "Failed to load the doctor profile.",
    );
  }

  return profileByUserId ?? null;
}

async function loadDoctorProfileByUserId(
  doctorUserId: string,
): Promise<DoctorProfileRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .select(
          "user_id, slug, photo_path, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency",
        )
        .eq("verification_status", "verified")
        .eq("is_accepting_patients", true)
        .eq("user_id", doctorUserId)
        .maybeSingle<DoctorProfileRecord>())(),
    8000,
  );

  if (error) {
    if (isMissingDoctorPhotoColumnError(error)) {
      const fallbackByUserId = await withTimeout(
        (async () =>
          supabaseServer
            .from("doctor_profiles")
            .select(
              "user_id, slug, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency",
            )
            .eq("verification_status", "verified")
            .eq("is_accepting_patients", true)
            .eq("user_id", doctorUserId)
            .maybeSingle<Omit<DoctorProfileRecord, "photo_path">>())(),
        8000,
      );

      if (fallbackByUserId.error) {
        throw new Error(
          fallbackByUserId.error.message ||
            "Failed to load the doctor profile.",
        );
      }

      return fallbackByUserId.data
        ? {
            ...fallbackByUserId.data,
            photo_path: null,
          }
        : null;
    }

    throw new Error(error.message || "Failed to load the doctor profile.");
  }

  return data ?? null;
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

async function loadDoctorSlots(
  doctorUserIds: string[],
  options: LoadDoctorSlotsOptions = {},
): Promise<Map<string, SlotRecord[]>> {
  const uniqueDoctorUserIds = [...new Set(doctorUserIds)];

  if (uniqueDoctorUserIds.length === 0) {
    return new Map();
  }

  if (options.refreshAvailability) {
    const [expiredPaymentHolds] = await Promise.all([
      expirePendingPaymentHolds(),
      ensureRecurringAvailabilitySlots(uniqueDoctorUserIds),
    ]);

    if (expiredPaymentHolds.releasedDoctorUserIds.length > 0) {
      invalidateDoctorDirectoryCache();
    }
  }

  const slotWindow = getBookableSlotWindow();

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .select(
          "id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
        )
        .in("doctor_user_id", uniqueDoctorUserIds)
        .eq("status", "available")
        .gte("starts_at", slotWindow.startsAtIso)
        .lte("starts_at", slotWindow.endsAtIso)
        .order("starts_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load doctor availability slots.",
    );
  }

  const slots = (data ?? []) as SlotRecord[];
  const normalizedSlots = options.normalizeLegacySlots
    ? (await normalizeLegacyAvailableSlots(slots)).slots
    : slots;
  const grouped = new Map<string, SlotRecord[]>();

  for (const slot of normalizedSlots) {
    if (!isWithinBookableSlotWindow(slot.starts_at, slotWindow)) {
      continue;
    }

    const current = grouped.get(slot.doctor_user_id) ?? [];
    current.push(slot);
    grouped.set(slot.doctor_user_id, current);
  }

  return grouped;
}

async function loadDoctorSpecializations(
  doctorUserIds: string[],
): Promise<Map<string, MedicalSpecializationRecord[]>> {
  const uniqueDoctorUserIds = [...new Set(doctorUserIds)];

  if (uniqueDoctorUserIds.length === 0) {
    return new Map();
  }

  const { data: assignmentData, error: assignmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_specialization_assignments")
        .select("doctor_user_id, specialization_id, is_primary")
        .in("doctor_user_id", uniqueDoctorUserIds))(),
    8000,
  );

  if (assignmentError) {
    throw new Error(
      assignmentError.message ||
        "Failed to load doctor specialization assignments.",
    );
  }

  const assignments = (assignmentData ??
    []) as DoctorSpecializationAssignmentRecord[];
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
  const assignmentsByDoctorId = new Map<
    string,
    DoctorSpecializationAssignmentRecord[]
  >();

  for (const assignment of assignments) {
    const current = assignmentsByDoctorId.get(assignment.doctor_user_id) ?? [];
    current.push(assignment);
    assignmentsByDoctorId.set(assignment.doctor_user_id, current);
  }

  for (const doctorUserId of uniqueDoctorUserIds) {
    const doctorAssignments = (
      assignmentsByDoctorId.get(doctorUserId) ?? []
    ).sort(
      (left, right) =>
        Number(Boolean(right.is_primary)) - Number(Boolean(left.is_primary)),
    );

    const seen = new Set<number>();
    const doctorSpecializations: MedicalSpecializationRecord[] = [];

    for (const assignment of doctorAssignments) {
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
      doctorSpecializations.push(specialization);
    }

    if (doctorSpecializations.length > 0) {
      grouped.set(doctorUserId, doctorSpecializations);
    }
  }

  return grouped;
}

async function hydrateDoctorRecords(
  doctorProfiles: DoctorProfileRecord[],
  options?: {
    refreshAvailability?: boolean;
    normalizeLegacySlots?: boolean;
  },
): Promise<DoctorRecord[]> {
  const doctorUserIds = doctorProfiles.map((entry) => entry.user_id);
  const [profilesById, slotsByDoctorId, specializationsByDoctorId] =
    await Promise.all([
      loadProfiles(doctorUserIds),
      loadDoctorSlots(doctorUserIds, options),
      loadDoctorSpecializations(doctorUserIds),
    ]);

  return Promise.all(
    doctorProfiles.map((entry) =>
      buildDoctorRecord(
        entry,
        profilesById.get(entry.user_id),
        slotsByDoctorId.get(entry.user_id) ?? [],
        specializationsByDoctorId.get(entry.user_id) ?? [],
      ),
    ),
  );
}

export function invalidateDoctorDirectoryCache(): void {
  revalidateTag(DOCTOR_DIRECTORY_CACHE_TAG, "max");
}

async function buildDoctorDirectory(): Promise<DoctorRecord[]> {
  const doctorProfiles = await loadDoctorProfiles();
  return hydrateDoctorRecords(doctorProfiles);
}

async function buildDoctorById(
  doctorId: string,
  options?: {
    refreshAvailability?: boolean;
    normalizeLegacySlots?: boolean;
  },
): Promise<DoctorRecord | null> {
  const doctorProfile = await loadDoctorProfileById(doctorId);

  if (!doctorProfile) {
    return null;
  }

  const [doctor] = await hydrateDoctorRecords([doctorProfile], options);
  return doctor ?? null;
}

const getCachedDoctorDirectory = unstable_cache(
  async () => buildDoctorDirectory(),
  ["doctor-directory"],
  {
    revalidate: DOCTOR_DIRECTORY_REVALIDATE_SECONDS,
    tags: [DOCTOR_DIRECTORY_CACHE_TAG],
  },
);

async function buildDoctorRecord(
  profile: DoctorProfileRecord,
  person: ProfileRecord | undefined,
  slots: SlotRecord[],
  specializations: MedicalSpecializationRecord[],
): Promise<DoctorRecord> {
  const content = FALLBACK_DOCTOR_CONTENT[profile.slug] ?? {
    specialization: "Verified SheHealy doctor",
    focusAreas: ["Emotional support"],
    city: "Online",
    credentials: ["Verified doctor on SheHealy"],
    careStyle: ["Supportive"],
    idealFor: ["Patients looking for guided follow-up care"],
    sessionOverview:
      "This doctor profile is available for consultation and follow-up care through SheHealy.",
  };

  const specializationNames = specializations
    .map((entry) => entry.name.trim())
    .filter(Boolean);
  const specializationLabel = specializationNames[0] ?? content.specialization;
  const focusAreas =
    specializationNames.length > 0 ? specializationNames : content.focusAreas;

  const mappedSlots = slots.map<DoctorSlotRecord>((slot) => ({
    id: slot.id,
    label: formatSlotLabel(slot.starts_at, slot.ends_at),
    startsAt: slot.starts_at,
    endsAt: slot.ends_at,
    mode: slot.mode,
    locationLabel: slot.location_label,
    meetingProvider: slot.meeting_provider,
  }));

  const firstSlot = mappedSlots[0];
  const photoUrl = createDoctorProfilePhotoProxyUrl(
    profile.slug,
    profile.photo_path,
  );

  return {
    id: profile.slug,
    userId: profile.user_id,
    name: formatDoctorDisplayName(person?.full_name, profile.slug),
    slug: profile.slug,
    photoUrl,
    title: content.title ?? "SheHealy doctor",
    specialization: specializationLabel,
    focusAreas,
    experienceYears: profile.years_experience ?? 0,
    languages: profile.languages ?? [],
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

export async function listDoctors(): Promise<DoctorRecord[]> {
  return getCachedDoctorDirectory();
}

export async function getDoctorById(
  doctorId: string,
): Promise<DoctorRecord | null> {
  return buildDoctorById(doctorId, {
    refreshAvailability: true,
    normalizeLegacySlots: true,
  });
}

export async function getVerifiedDoctorProfilePhotoPath(
  doctorId: string,
): Promise<string | null> {
  const doctorProfile = await loadDoctorProfileById(doctorId);

  return doctorProfile?.photo_path ?? null;
}

export async function getDoctorAppointmentDetailByUserId(
  doctorUserId: string,
): Promise<DoctorAppointmentDetailRecord | null> {
  const doctorProfile = await loadDoctorProfileByUserId(doctorUserId);

  if (!doctorProfile) {
    return null;
  }

  const [profilesById, specializationsByDoctorId] = await Promise.all([
    loadProfiles([doctorProfile.user_id]),
    loadDoctorSpecializations([doctorProfile.user_id]),
  ]);
  const content = FALLBACK_DOCTOR_CONTENT[doctorProfile.slug] ?? {
    specialization: "Verified SheHealy doctor",
    focusAreas: ["Emotional support"],
    city: "Online",
    credentials: ["Verified doctor on SheHealy"],
    careStyle: ["Supportive"],
    idealFor: ["Patients looking for guided follow-up care"],
    sessionOverview:
      "This doctor profile is available for consultation and follow-up care through SheHealy.",
  };
  const specializationNames = (
    specializationsByDoctorId.get(doctorProfile.user_id) ?? []
  )
    .map((entry) => entry.name.trim())
    .filter(Boolean);

  return {
    userId: doctorProfile.user_id,
    slug: doctorProfile.slug,
    name: formatDoctorDisplayName(
      profilesById.get(doctorProfile.user_id)?.full_name,
      doctorProfile.slug,
    ),
    title: content.title ?? "SheHealy doctor",
    specialization: specializationNames[0] ?? content.specialization,
    experienceYears: doctorProfile.years_experience ?? 0,
    languages: doctorProfile.languages ?? [],
    consultationModes: doctorProfile.consultation_modes ?? [],
    city: content.city,
    bio: doctorProfile.bio?.trim() || "No bio available yet.",
    feeAmount: doctorProfile.fee_amount,
    feeCurrency: doctorProfile.fee_currency,
  };
}

export function getDoctorSlotById(
  doctor: DoctorRecord,
  slotId: string,
): DoctorSlotRecord | null {
  return doctor.slots.find((slot) => slot.id === slotId) ?? null;
}

export function formatDoctorMode(mode: DoctorConsultationMode): string {
  return formatModeLabel(mode);
}

export type {
  DoctorConsultationMode as HealerConsultationMode,
  DoctorLanguage as HealerLanguage,
  DoctorSlotRecord as HealerSlotRecord,
  DoctorRecord as HealerRecord,
  DoctorAppointmentDetailRecord as HealerAppointmentDetailRecord,
};
export {
  invalidateDoctorDirectoryCache as invalidateHealerDirectoryCache,
  getVerifiedDoctorProfilePhotoPath as getVerifiedHealerProfilePhotoPath,
  getDoctorAppointmentDetailByUserId as getHealerAppointmentDetailByUserId,
  listDoctors as listHealers,
  getDoctorById as getHealerById,
};
