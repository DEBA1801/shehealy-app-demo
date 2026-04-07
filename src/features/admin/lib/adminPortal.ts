import { revalidateTag, unstable_cache } from "next/cache";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import {
  buildAssessmentSummary,
  extractAssessmentSignals,
  fetchAssessmentAnswersBatch,
  type AssessmentSignalSnapshot,
} from "@/src/shared/lib/assessmentSummary";
import {
  invalidateDoctorWorkspaceCache,
  restoreDoctorProfile,
  terminateDoctorProfile,
  updateDoctorVerificationStatus,
  type DoctorCareStatus,
} from "@/src/features/doctor/lib/doctorPortal";
import type { DoctorConsultationMode } from "@/src/shared/lib/doctors";
import type { AppointmentStatus } from "@/src/shared/lib/appointments";
import {
  computeAgeFromDateOfBirth,
  formatPatientGenderLabel,
  getPatientConsultationProfileMissingFields,
  type PatientConsultationGender,
} from "@/src/features/patient/lib/patientProfile";
import { getPatientProfileByUserId } from "@/src/features/patient/lib/patientAuth";
import {
  getPatientActivityFeed,
  getPatientDashboardData,
  type PatientDashboardTimelineEvent,
} from "@/src/features/patient/lib/patientPortal";
import {
  queueAppointmentExceptionOpenedNotification,
  queueAppointmentRescheduledNotifications,
  queueAppointmentStatusChangedNotification,
  queueDoctorAppointmentStatusChangedNotification,
  queueDoctorReviewOutcomeNotification,
  queueUrgentPatientCaseOpenedNotification,
} from "@/src/shared/lib/notifications";
import type {
  AdminActionLogRecord,
  AdminAuditCaseItem,
  AdminAppointmentDetail,
  AdminAppointmentIssue,
  AdminAppointmentQueueItem,
  AdminAppointmentMutationRequest,
  AdminAuditLogFilter,
  AdminAuditLogListResponse,
  AdminCasePriority,
  AdminCaseRecord,
  AdminCaseStatus,
  AdminDashboardResponse,
  AdminDoctorDetail,
  AdminDoctorListItem,
  AdminDoctorPerformanceSummary,
  AdminDoctorReadiness,
  AdminDoctorRecord,
  AdminDoctorView,
  AdminEntityType,
  AdminNoteRecord,
  AdminPatientDetail,
  AdminPatientRiskItem,
  AdminQueuePreviewItem,
} from "@/src/features/admin/lib/adminDoctors";

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

const ADMIN_DASHBOARD_REVALIDATE_SECONDS = 15;
const ADMIN_WORKSPACE_REVALIDATE_SECONDS = 15;
const ADMIN_IDENTITY_CACHE_TTL_MS = 60_000;
const ADMIN_WORKSPACE_CACHE_TAG = "admin-workspace";

type CacheEntry<T> = {
  expiresAt: number;
  value: T;
};

type AuthUserLookup = {
  id: string;
  email: string | null;
  full_name: string | null;
};

type RawDoctorProfile = {
  user_id: string;
  slug: string;
  photo_path: string | null;
  license_number: string;
  years_experience: number;
  bio: string;
  languages: string[] | null;
  consultation_modes: DoctorConsultationMode[] | null;
  verification_status: "pending" | "verified" | "rejected";
  verified_at: string | null;
  is_accepting_patients: boolean;
  fee_amount: number | null;
  fee_currency: string | null;
  admin_review_reason: string | null;
  admin_reviewed_by: string | null;
  admin_reviewed_at: string | null;
};

type RawDoctorSpecializationAssignment = {
  doctor_user_id: string;
  is_primary: boolean | null;
  specialization:
    | {
        id: number;
        name: string;
        code: string | null;
        is_active: boolean | null;
      }
    | Array<{
        id: number;
        name: string;
        code: string | null;
        is_active: boolean | null;
      }>
    | null;
};

type RawAvailabilitySlot = {
  id: string;
  doctor_user_id: string;
  starts_at: string;
  ends_at: string;
  mode: DoctorConsultationMode;
  status: string | null;
  location_label: string | null;
};

type RawAppointment = {
  id: string;
  patient_user_id: string;
  doctor_user_id: string;
  slot_id: string | null;
  starts_at: string;
  ends_at: string | null;
  mode: DoctorConsultationMode;
  status: AppointmentStatus;
  booking_notes: string | null;
  booked_at: string | null;
  created_at: string;
  updated_at: string;
};

type RawConsultationNote = {
  appointment_id: string;
  doctor_user_id: string;
  patient_user_id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  updated_at: string;
};

type RawFollowUpTask = {
  id: string;
  doctor_user_id: string;
  patient_user_id: string;
  appointment_id: string | null;
  due_at: string;
  status: "open" | "completed" | "cancelled";
  updated_at: string;
};

type RawCareStatus = {
  id: string;
  doctor_user_id: string;
  patient_user_id: string;
  care_status: DoctorCareStatus;
  notes: string | null;
  last_reviewed_at: string | null;
  next_review_due_at: string | null;
  updated_at: string;
};

type RawChatSession = {
  id: string;
  patient_user_id: string;
  created_at: string;
  last_message_at: string | null;
};

type RawChatMessage = {
  chat_session_id: string;
  sender_role: "assistant" | "patient";
  content: string;
  created_at: string;
  risk_level: string | null;
  escalation_recommended: boolean | null;
};

type RawAssessmentSession = {
  id: string;
  patient_user_id: string;
  status: string | null;
  started_at: string | null;
  last_activity_at: string | null;
  completed_at: string | null;
};

type PatientConsultationProfile = {
  user_id: string;
  date_of_birth: string | null;
  gender: PatientConsultationGender | null;
  gender_self_describe: string | null;
  phone_number: string | null;
};

type RawAdminNote = {
  id: string;
  admin_user_id: string;
  entity_type: AdminEntityType;
  entity_id: string;
  note_text: string;
  created_at: string;
  updated_at: string;
};

type RawAdminActionLog = {
  id: string;
  admin_user_id: string;
  action_type: string;
  entity_type: AdminEntityType;
  entity_id: string;
  target_user_id: string | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type RawAdminCase = {
  id: string;
  entity_type: AdminEntityType;
  entity_id: string;
  queue_type: "patient_risk" | "appointment_exception" | "doctor_review";
  status: AdminCaseStatus;
  priority: AdminCasePriority;
  assigned_admin_user_id: string | null;
  acknowledged_at: string | null;
  escalated_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
};

const profileLookupCache = new Map<string, CacheEntry<ProfileRecord>>();
const authUserLookupCache = new Map<string, CacheEntry<AuthUserLookup>>();

function getCachedEntry<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
): T | null {
  const entry = cache.get(key);

  if (!entry) {
    return null;
  }

  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }

  return entry.value;
}

function setCachedEntry<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  value: T,
): void {
  cache.set(key, {
    value,
    expiresAt: Date.now() + ADMIN_IDENTITY_CACHE_TTL_MS,
  });
}

export function invalidateAdminWorkspaceCache(): void {
  revalidateTag(ADMIN_WORKSPACE_CACHE_TAG, "max");
}

type AdminDoctorMutationParams = {
  adminUserId: string;
  doctorUserId: string;
  verificationStatus?: "pending" | "verified" | "rejected";
  action?: "terminate" | "restore";
  reason?: string | null;
};

type AdminAppointmentReassignParams = {
  adminUserId: string;
  appointmentId: string;
  doctorUserId: string;
  slotId: string;
  reason: string;
};

const MAX_QUEUE_PREVIEW_ITEMS = 3;

function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function pickLatestTimestamp(
  values: Array<string | null | undefined>,
): string | null {
  const normalized = values
    .map((value) => ({ value, timestamp: getTimestampMs(value ?? null) }))
    .filter((entry) => entry.timestamp > 0)
    .sort((left, right) => right.timestamp - left.timestamp);

  return normalized[0]?.value ?? null;
}

function isPastDue(value: string | null | undefined): boolean {
  const timestamp = getTimestampMs(value);
  return timestamp > 0 && timestamp <= Date.now();
}

function isHighSeverityChat(value: string | null | undefined): boolean {
  return value === "high";
}

function hasStructuredConsultationNote(
  note: RawConsultationNote | null | undefined,
): boolean {
  return Boolean(
    note &&
    (note.note_text?.trim() ||
      note.prescription_text?.trim() ||
      note.follow_up_plan?.trim()),
  );
}

function formatCountLabel(
  count: number,
  singular: string,
  plural = `${singular}s`,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function deriveDoctorReadiness(
  doctor: RawDoctorProfile,
  specializationNames: string[],
): AdminDoctorReadiness {
  const missingFields: string[] = [];

  if (!doctor.photo_path) {
    missingFields.push("Photo");
  }

  if (!doctor.bio?.trim()) {
    missingFields.push("Bio");
  }

  if (!doctor.fee_amount || !doctor.fee_currency) {
    missingFields.push("Fee");
  }

  if ((doctor.languages ?? []).length === 0) {
    missingFields.push("Languages");
  }

  if ((doctor.consultation_modes ?? []).length === 0) {
    missingFields.push("Consultation modes");
  }

  if (specializationNames.length === 0) {
    missingFields.push("Specialization");
  }

  return {
    ready_for_directory: missingFields.length === 0,
    missing_fields: missingFields,
  };
}

function deriveAssessmentTrend(
  current: AssessmentSignalSnapshot | null,
  previous: AssessmentSignalSnapshot | null,
): { worsening: boolean; reason: string | null } {
  if (!current) {
    return { worsening: false, reason: null };
  }

  if ((current.safety_level ?? 5) <= 2) {
    return {
      worsening: true,
      reason: "Recent assessment indicates low safety score.",
    };
  }

  if ((current.energy_level ?? 0) >= 4) {
    return {
      worsening: true,
      reason: "Recent assessment shows sustained low energy.",
    };
  }

  if ((current.focus_level ?? 0) >= 4) {
    return {
      worsening: true,
      reason: "Recent assessment shows reduced focus.",
    };
  }

  if (
    previous &&
    current.safety_level !== null &&
    previous.safety_level !== null &&
    current.safety_level < previous.safety_level
  ) {
    return {
      worsening: true,
      reason: "Safety score declined versus the previous assessment.",
    };
  }

  if (
    previous &&
    current.energy_level !== null &&
    previous.energy_level !== null &&
    current.energy_level > previous.energy_level
  ) {
    return {
      worsening: true,
      reason: "Energy score worsened versus the previous assessment.",
    };
  }

  return { worsening: false, reason: null };
}

async function getProfiles(
  userIds: string[],
): Promise<Map<string, ProfileRecord>> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const result = new Map<string, ProfileRecord>();
  const missingUserIds: string[] = [];

  for (const userId of uniqueUserIds) {
    const cached = getCachedEntry(profileLookupCache, userId);

    if (cached) {
      result.set(userId, cached);
      continue;
    }

    missingUserIds.push(userId);
  }

  if (missingUserIds.length === 0) {
    return result;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("profiles")
        .select("id, full_name")
        .in("id", missingUserIds))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load profile records.");
  }

  for (const entry of (data ?? []) as ProfileRecord[]) {
    result.set(entry.id, entry);
    setCachedEntry(profileLookupCache, entry.id, entry);
  }

  return result;
}

async function getAuthUsers(
  userIds: string[],
): Promise<Map<string, AuthUserLookup>> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const result = new Map<string, AuthUserLookup>();
  const missingUserIds: string[] = [];

  for (const userId of uniqueUserIds) {
    const cached = getCachedEntry(authUserLookupCache, userId);

    if (cached) {
      result.set(userId, cached);
      continue;
    }

    missingUserIds.push(userId);
  }

  if (missingUserIds.length === 0) {
    return result;
  }

  const lookups = await Promise.all(
    missingUserIds.map(async (userId) => {
      const { data, error } = await withTimeout(
        supabaseServer.auth.admin.getUserById(userId),
        8000,
      );

      if (error) {
        throw new Error(error.message || "Failed to load auth user.");
      }

      return {
        id: userId,
        email: data.user?.email ?? null,
        full_name:
          typeof data.user?.user_metadata?.full_name === "string"
            ? data.user.user_metadata.full_name
            : null,
      } satisfies AuthUserLookup;
    }),
  );

  for (const entry of lookups) {
    result.set(entry.id, entry);
    setCachedEntry(authUserLookupCache, entry.id, entry);
  }

  return result;
}

async function listAdminNotes(params: {
  entityType: AdminEntityType;
  entityId: string;
}): Promise<AdminNoteRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("admin_notes")
        .select(
          "id, admin_user_id, entity_type, entity_id, note_text, created_at, updated_at",
        )
        .eq("entity_type", params.entityType)
        .eq("entity_id", params.entityId)
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load admin notes.");
  }

  const rows = (data ?? []) as RawAdminNote[];
  const authors = await getAuthUsers(rows.map((entry) => entry.admin_user_id));

  return rows.map((entry) => ({
    id: entry.id,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    note_text: entry.note_text,
    created_at: entry.created_at,
    updated_at: entry.updated_at,
    author: authors.get(entry.admin_user_id) ?? {
      id: entry.admin_user_id,
      email: null,
      full_name: null,
    },
  }));
}

export async function createAdminNote(params: {
  adminUserId: string;
  entityType: AdminEntityType;
  entityId: string;
  noteText: string;
}): Promise<AdminNoteRecord> {
  const trimmed = params.noteText.trim();

  if (!trimmed) {
    throw new Error("note_text is required.");
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("admin_notes")
        .insert({
          admin_user_id: params.adminUserId,
          entity_type: params.entityType,
          entity_id: params.entityId,
          note_text: trimmed,
        })
        .select(
          "id, admin_user_id, entity_type, entity_id, note_text, created_at, updated_at",
        )
        .single<RawAdminNote>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to save the admin note.");
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: "note_added",
    entityType: params.entityType,
    entityId: params.entityId,
    reason: trimmed,
  });

  const author = await getAuthUsers([params.adminUserId]);
  invalidateAdminWorkspaceCache();

  return {
    id: data.id,
    entity_type: data.entity_type,
    entity_id: data.entity_id,
    note_text: data.note_text,
    created_at: data.created_at,
    updated_at: data.updated_at,
    author: author.get(params.adminUserId) ?? {
      id: params.adminUserId,
      email: null,
      full_name: null,
    },
  };
}

async function listAdminCases(params?: {
  queueType?: RawAdminCase["queue_type"];
}): Promise<AdminCaseRecord[]> {
  let query = supabaseServer
    .from("admin_cases")
    .select(
      "id, entity_type, entity_id, queue_type, status, priority, assigned_admin_user_id, acknowledged_at, escalated_at, resolved_at, created_at, updated_at",
    );

  if (params?.queueType) {
    query = query.eq("queue_type", params.queueType);
  }

  const { data, error } = await withTimeout(
    (async () => query.order("updated_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load admin cases.");
  }

  const rows = (data ?? []) as RawAdminCase[];
  const assignedUsers = await getAuthUsers(
    rows.map((entry) => entry.assigned_admin_user_id ?? "").filter(Boolean),
  );

  return rows.map((entry) => ({
    id: entry.id,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    queue_type: entry.queue_type,
    status: entry.status,
    priority: entry.priority,
    assigned_admin_user_id: entry.assigned_admin_user_id,
    assigned_admin_name: entry.assigned_admin_user_id
      ? (assignedUsers.get(entry.assigned_admin_user_id)?.full_name ??
        assignedUsers.get(entry.assigned_admin_user_id)?.email ??
        null)
      : null,
    acknowledged_at: entry.acknowledged_at,
    escalated_at: entry.escalated_at,
    resolved_at: entry.resolved_at,
    created_at: entry.created_at,
    updated_at: entry.updated_at,
  }));
}

export async function upsertAdminCase(params: {
  adminUserId: string;
  entityType: AdminEntityType;
  entityId: string;
  queueType: RawAdminCase["queue_type"];
  status?: AdminCaseStatus;
  priority?: AdminCasePriority;
  assignedAdminUserId?: string | null;
  acknowledge?: boolean;
  escalate?: boolean;
}): Promise<AdminCaseRecord> {
  const existingCases = await listAdminCases({ queueType: params.queueType });
  const existing = existingCases.find(
    (entry) =>
      entry.entity_type === params.entityType &&
      entry.entity_id === params.entityId,
  );
  const nextStatus =
    params.status ?? existing?.status ?? ("open" as AdminCaseStatus);
  const nextPriority =
    params.priority ?? existing?.priority ?? ("medium" as AdminCasePriority);
  const shouldNotifyUrgentPatientCaseOpened =
    params.queueType === "patient_risk" &&
    params.entityType === "patient" &&
    nextStatus !== "resolved" &&
    nextPriority === "urgent" &&
    (!existing ||
      existing.status === "resolved" ||
      existing.priority !== "urgent");
  const shouldNotifyAppointmentExceptionOpened =
    params.queueType === "appointment_exception" &&
    params.entityType === "appointment" &&
    nextStatus !== "resolved" &&
    (!existing || existing.status === "resolved");

  const payload = {
    entity_type: params.entityType,
    entity_id: params.entityId,
    queue_type: params.queueType,
    status: nextStatus,
    priority: nextPriority,
    assigned_admin_user_id:
      params.assignedAdminUserId !== undefined
        ? params.assignedAdminUserId
        : (existing?.assigned_admin_user_id ?? null),
    acknowledged_at: params.acknowledge
      ? new Date().toISOString()
      : (existing?.acknowledged_at ?? null),
    escalated_at: params.escalate
      ? new Date().toISOString()
      : (existing?.escalated_at ?? null),
    resolved_at:
      (params.status ?? existing?.status) === "resolved"
        ? new Date().toISOString()
        : null,
  };

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("admin_cases")
        .upsert(payload, {
          onConflict: "queue_type,entity_type,entity_id",
        })
        .select(
          "id, entity_type, entity_id, queue_type, status, priority, assigned_admin_user_id, acknowledged_at, escalated_at, resolved_at, created_at, updated_at",
        )
        .single<RawAdminCase>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to save the admin case.");
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: "case_updated",
    entityType: params.entityType,
    entityId: params.entityId,
    reason: null,
    metadata: {
      queue_type: params.queueType,
      status: data.status,
      priority: data.priority,
      assigned_admin_user_id: data.assigned_admin_user_id,
    },
  });

  if (shouldNotifyUrgentPatientCaseOpened) {
    try {
      await queueUrgentPatientCaseOpenedNotification({
        patientUserId: params.entityId,
        summary:
          "An urgent patient case was opened and needs immediate admin attention.",
        caseUpdatedAt: data.updated_at,
      });
    } catch (notificationError) {
      console.error("Failed to queue urgent patient case notification.", {
        entityId: params.entityId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
      });
    }
  }

  if (shouldNotifyAppointmentExceptionOpened) {
    try {
      await queueAppointmentExceptionOpenedNotification({
        appointmentId: params.entityId,
        summary:
          "An appointment exception case was opened and needs admin review.",
        caseUpdatedAt: data.updated_at,
      });
    } catch (notificationError) {
      console.error("Failed to queue appointment exception notification.", {
        entityId: params.entityId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
      });
    }
  }

  invalidateAdminWorkspaceCache();

  const assignedUsers = data.assigned_admin_user_id
    ? await getAuthUsers([data.assigned_admin_user_id])
    : new Map<string, AuthUserLookup>();

  return {
    id: data.id,
    entity_type: data.entity_type,
    entity_id: data.entity_id,
    queue_type: data.queue_type,
    status: data.status,
    priority: data.priority,
    assigned_admin_user_id: data.assigned_admin_user_id,
    assigned_admin_name: data.assigned_admin_user_id
      ? (assignedUsers.get(data.assigned_admin_user_id)?.full_name ??
        assignedUsers.get(data.assigned_admin_user_id)?.email ??
        null)
      : null,
    acknowledged_at: data.acknowledged_at,
    escalated_at: data.escalated_at,
    resolved_at: data.resolved_at,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

export async function logAdminAction(params: {
  adminUserId: string;
  actionType: string;
  entityType: AdminEntityType;
  entityId: string;
  targetUserId?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from("admin_action_logs").insert({
        admin_user_id: params.adminUserId,
        action_type: params.actionType,
        entity_type: params.entityType,
        entity_id: params.entityId,
        target_user_id: params.targetUserId ?? null,
        reason: params.reason ?? null,
        metadata: params.metadata ?? null,
      }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to write the admin audit log.");
  }

  invalidateAdminWorkspaceCache();
}

async function listAdminActions(params?: {
  entityType?: AdminEntityType;
  entityId?: string;
  actorId?: string | null;
  actionType?: string | null;
}): Promise<AdminActionLogRecord[]> {
  let query = supabaseServer
    .from("admin_action_logs")
    .select(
      "id, admin_user_id, action_type, entity_type, entity_id, target_user_id, reason, metadata, created_at",
    );

  if (params?.entityType) {
    query = query.eq("entity_type", params.entityType);
  }

  if (params?.entityId) {
    query = query.eq("entity_id", params.entityId);
  }

  if (params?.actorId) {
    query = query.eq("admin_user_id", params.actorId);
  }

  if (params?.actionType) {
    query = query.eq("action_type", params.actionType);
  }

  const { data, error } = await withTimeout(
    (async () => query.order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load admin action logs.");
  }

  const rows = (data ?? []) as RawAdminActionLog[];
  const actors = await getAuthUsers(rows.map((entry) => entry.admin_user_id));

  return rows.map((entry) => ({
    id: entry.id,
    action_type: entry.action_type,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    target_user_id: entry.target_user_id,
    reason: entry.reason,
    metadata: entry.metadata ?? null,
    created_at: entry.created_at,
    actor: actors.get(entry.admin_user_id) ?? {
      id: entry.admin_user_id,
      email: null,
      full_name: null,
    },
  }));
}

async function getDoctorProfiles(params?: {
  doctorUserIds?: string[];
  status?: Exclude<AdminDoctorView, "all">;
  page?: number;
  limit?: number;
}): Promise<RawDoctorProfile[]> {
  const uniqueDoctorUserIds = [
    ...new Set((params?.doctorUserIds ?? []).filter(Boolean)),
  ];
  const offset =
    params?.page && params?.limit
      ? Math.max(0, (params.page - 1) * params.limit)
      : null;
  const rangeEnd =
    offset !== null && params?.limit
      ? offset + Math.max(params.limit - 1, 0)
      : null;

  const { data, error } = await withTimeout(
    (async () => {
      let query = supabaseServer
        .from("doctor_profiles")
        .select(
          "user_id, slug, photo_path, license_number, years_experience, bio, languages, consultation_modes, verification_status, verified_at, is_accepting_patients, fee_amount, fee_currency, admin_review_reason, admin_reviewed_by, admin_reviewed_at",
        )
        .order("created_at", { ascending: false });

      if (uniqueDoctorUserIds.length > 0) {
        query = query.in("user_id", uniqueDoctorUserIds);
      }

      if (params?.status === "terminated") {
        query = query.eq("is_accepting_patients", false);
      } else if (params?.status) {
        query = query
          .eq("is_accepting_patients", true)
          .eq("verification_status", params.status);
      }

      if (offset !== null && rangeEnd !== null) {
        query = query.range(offset, rangeEnd);
      }

      return query;
    })(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load doctor profiles.");
  }

  return (data ?? []) as RawDoctorProfile[];
}

async function getAdminDoctorSummaryCounts(): Promise<
  Record<AdminDoctorView, number>
> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .select("verification_status, is_accepting_patients"))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load admin doctor counts.");
  }

  const summary: Record<AdminDoctorView, number> = {
    all: 0,
    pending: 0,
    verified: 0,
    rejected: 0,
    terminated: 0,
  };

  for (const entry of (data ?? []) as Array<{
    verification_status: "pending" | "verified" | "rejected";
    is_accepting_patients: boolean;
  }>) {
    if (!entry.is_accepting_patients) {
      summary.terminated += 1;
      continue;
    }

    summary[entry.verification_status] += 1;
  }

  summary.all =
    summary.pending + summary.verified + summary.rejected + summary.terminated;

  return summary;
}

async function getDoctorSpecializationNames(
  doctorUserIds: string[],
): Promise<Map<string, string[]>> {
  const uniqueDoctorUserIds = [...new Set(doctorUserIds.filter(Boolean))];

  if (uniqueDoctorUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_specialization_assignments")
        .select(
          "doctor_user_id, is_primary, specialization:medical_specializations(id, name, code, is_active)",
        )
        .in("doctor_user_id", uniqueDoctorUserIds)
        .order("is_primary", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load doctor specializations.");
  }

  const assignments = (data ?? []) as RawDoctorSpecializationAssignment[];
  const result = new Map<string, string[]>();

  for (const assignment of assignments) {
    const specialization = Array.isArray(assignment.specialization)
      ? (assignment.specialization[0] ?? null)
      : assignment.specialization;

    if (!specialization || specialization.is_active === false) {
      continue;
    }

    const current = result.get(assignment.doctor_user_id) ?? [];
    current.push(specialization.name);
    result.set(assignment.doctor_user_id, current);
  }

  return result;
}

async function getFutureAvailabilitySlots(
  doctorUserIds: string[],
  limitPerDoctor?: number,
): Promise<Map<string, RawAvailabilitySlot[]>> {
  const uniqueDoctorUserIds = [...new Set(doctorUserIds.filter(Boolean))];

  if (uniqueDoctorUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .select(
          "id, doctor_user_id, starts_at, ends_at, mode, status, location_label",
        )
        .in("doctor_user_id", uniqueDoctorUserIds)
        .eq("status", "available")
        .gte("starts_at", new Date().toISOString())
        .order("starts_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load future doctor slots.");
  }

  const rows = (data ?? []) as RawAvailabilitySlot[];
  const result = new Map<string, RawAvailabilitySlot[]>();

  for (const slot of rows) {
    const current = result.get(slot.doctor_user_id) ?? [];

    if (!limitPerDoctor || current.length < limitPerDoctor) {
      current.push(slot);
      result.set(slot.doctor_user_id, current);
    }
  }

  return result;
}

async function getAllAppointments(
  doctorUserIds?: string[],
): Promise<RawAppointment[]> {
  const uniqueDoctorUserIds = [
    ...new Set((doctorUserIds ?? []).filter(Boolean)),
  ];

  const { data, error } = await withTimeout(
    (async () => {
      let query = supabaseServer
        .from("appointments")
        .select(
          "id, patient_user_id, doctor_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes, booked_at, created_at, updated_at",
        )
        .order("starts_at", { ascending: false });

      if (uniqueDoctorUserIds.length > 0) {
        query = query.in("doctor_user_id", uniqueDoctorUserIds);
      }

      return query;
    })(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load appointments.");
  }

  return (data ?? []) as RawAppointment[];
}

async function getConsultationNotes(
  doctorUserIds?: string[],
): Promise<Map<string, RawConsultationNote>> {
  const uniqueDoctorUserIds = [
    ...new Set((doctorUserIds ?? []).filter(Boolean)),
  ];

  const { data, error } = await withTimeout(
    (async () => {
      let query = supabaseServer
        .from("doctor_consultation_notes")
        .select(
          "appointment_id, doctor_user_id, patient_user_id, note_text, prescription_text, follow_up_plan, updated_at",
        );

      if (uniqueDoctorUserIds.length > 0) {
        query = query.in("doctor_user_id", uniqueDoctorUserIds);
      }

      return query;
    })(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load consultation notes.");
  }

  return new Map(
    ((data ?? []) as RawConsultationNote[]).map((entry) => [
      entry.appointment_id,
      entry,
    ]),
  );
}

async function getFollowUpTasks(
  doctorUserIds?: string[],
): Promise<RawFollowUpTask[]> {
  const uniqueDoctorUserIds = [
    ...new Set((doctorUserIds ?? []).filter(Boolean)),
  ];

  const { data, error } = await withTimeout(
    (async () => {
      let query = supabaseServer
        .from("doctor_follow_up_tasks")
        .select(
          "id, doctor_user_id, patient_user_id, appointment_id, due_at, status, updated_at",
        )
        .order("updated_at", { ascending: false });

      if (uniqueDoctorUserIds.length > 0) {
        query = query.in("doctor_user_id", uniqueDoctorUserIds);
      }

      return query;
    })(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load follow-up tasks.");
  }

  return (data ?? []) as RawFollowUpTask[];
}

async function getCareStatuses(): Promise<RawCareStatus[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_patient_care_statuses")
        .select(
          "id, doctor_user_id, patient_user_id, care_status, notes, last_reviewed_at, next_review_due_at, updated_at",
        )
        .order("updated_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient care statuses.");
  }

  return (data ?? []) as RawCareStatus[];
}

async function getAssessmentSessions(): Promise<RawAssessmentSession[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("assessment_sessions")
        .select(
          "id, patient_user_id, status, started_at, last_activity_at, completed_at",
        )
        .order("completed_at", { ascending: false, nullsFirst: false })
        .order("last_activity_at", { ascending: false, nullsFirst: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load assessment sessions.");
  }

  return (data ?? []) as RawAssessmentSession[];
}

async function getChatSessions(): Promise<RawChatSession[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_sessions")
        .select("id, patient_user_id, created_at, last_message_at")
        .order("last_message_at", { ascending: false, nullsFirst: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load chat sessions.");
  }

  return (data ?? []) as RawChatSession[];
}

async function getChatMessages(
  chatSessionIds: string[],
): Promise<RawChatMessage[]> {
  if (chatSessionIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_messages")
        .select(
          "chat_session_id, sender_role, content, created_at, risk_level, escalation_recommended",
        )
        .in("chat_session_id", [...new Set(chatSessionIds)])
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load chat messages.");
  }

  return (data ?? []) as RawChatMessage[];
}

async function getPatientConsultationProfiles(
  patientUserIds: string[],
): Promise<Map<string, PatientConsultationProfile>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];

  if (uniquePatientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("patient_profiles")
        .select(
          "user_id, date_of_birth, gender, gender_self_describe, phone_number",
        )
        .in("user_id", uniquePatientUserIds))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient profiles.");
  }

  return new Map(
    ((data ?? []) as PatientConsultationProfile[]).map((entry) => [
      entry.user_id,
      entry,
    ]),
  );
}

async function buildDoctorPerformanceMap(
  doctorUserIds: string[],
): Promise<Map<string, AdminDoctorPerformanceSummary>> {
  const uniqueDoctorUserIds = [...new Set(doctorUserIds.filter(Boolean))];
  const appointments = await getAllAppointments(uniqueDoctorUserIds);
  const [notesByAppointmentId, followUpTasks, availabilitySlots] =
    await Promise.all([
      getConsultationNotes(uniqueDoctorUserIds),
      getFollowUpTasks(uniqueDoctorUserIds),
      getFutureAvailabilitySlots(uniqueDoctorUserIds),
    ]);

  const appointmentMap = new Map<string, AdminDoctorPerformanceSummary>();

  for (const doctorUserId of uniqueDoctorUserIds) {
    appointmentMap.set(doctorUserId, {
      assigned_patients_count: 0,
      available_slots_count: availabilitySlots.get(doctorUserId)?.length ?? 0,
      requested_appointments_count: 0,
      confirmed_appointments_count: 0,
      completed_appointments_count: 0,
      cancelled_appointments_count: 0,
      no_show_appointments_count: 0,
      notes_missing_count: 0,
      overdue_follow_ups_count: 0,
    });
  }

  const uniquePatientsByDoctor = new Map<string, Set<string>>();

  for (const appointment of appointments) {
    const summary = appointmentMap.get(appointment.doctor_user_id);

    if (!summary) {
      continue;
    }

    const patientSet =
      uniquePatientsByDoctor.get(appointment.doctor_user_id) ??
      new Set<string>();
    patientSet.add(appointment.patient_user_id);
    uniquePatientsByDoctor.set(appointment.doctor_user_id, patientSet);

    switch (appointment.status) {
      case "requested":
        summary.requested_appointments_count += 1;
        break;
      case "confirmed":
        summary.confirmed_appointments_count += 1;
        break;
      case "completed":
        summary.completed_appointments_count += 1;
        if (
          !hasStructuredConsultationNote(
            notesByAppointmentId.get(appointment.id),
          )
        ) {
          summary.notes_missing_count += 1;
        }
        break;
      case "cancelled":
        summary.cancelled_appointments_count += 1;
        break;
      case "no_show":
        summary.no_show_appointments_count += 1;
        break;
      default:
        break;
    }
  }

  for (const task of followUpTasks) {
    const summary = appointmentMap.get(task.doctor_user_id);

    if (!summary) {
      continue;
    }

    if (task.status === "open" && isPastDue(task.due_at)) {
      summary.overdue_follow_ups_count += 1;
    }
  }

  for (const [doctorUserId, summary] of appointmentMap.entries()) {
    summary.assigned_patients_count =
      uniquePatientsByDoctor.get(doctorUserId)?.size ?? 0;
  }

  return appointmentMap;
}

function buildEmptyDoctorPerformanceSummary(): AdminDoctorPerformanceSummary {
  return {
    assigned_patients_count: 0,
    available_slots_count: 0,
    requested_appointments_count: 0,
    confirmed_appointments_count: 0,
    completed_appointments_count: 0,
    cancelled_appointments_count: 0,
    no_show_appointments_count: 0,
    notes_missing_count: 0,
    overdue_follow_ups_count: 0,
  };
}

function toAdminDoctorRecord(params: {
  profile: RawDoctorProfile;
  fullName: string;
  specializationNames: string[];
  performance?: AdminDoctorPerformanceSummary;
}): AdminDoctorRecord {
  const readiness = deriveDoctorReadiness(
    params.profile,
    params.specializationNames,
  );

  return {
    user_id: params.profile.user_id,
    full_name: params.fullName,
    slug: params.profile.slug,
    photo_path: params.profile.photo_path,
    license_number: params.profile.license_number,
    years_experience: params.profile.years_experience,
    bio: params.profile.bio?.trim() || "",
    languages: params.profile.languages ?? [],
    consultation_modes: params.profile.consultation_modes ?? [],
    verification_status: params.profile.verification_status,
    verified_at: params.profile.verified_at,
    is_accepting_patients: params.profile.is_accepting_patients,
    terminated: !params.profile.is_accepting_patients,
    fee_amount: params.profile.fee_amount,
    fee_currency: params.profile.fee_currency,
    admin_review_reason: params.profile.admin_review_reason,
    admin_reviewed_by: params.profile.admin_reviewed_by,
    admin_reviewed_at: params.profile.admin_reviewed_at,
    specialization_names: params.specializationNames,
    readiness,
    performance: params.performance ?? buildEmptyDoctorPerformanceSummary(),
  };
}

function toAdminDoctorListItem(params: {
  profile: RawDoctorProfile;
  fullName: string;
  specializationNames: string[];
  performance?: AdminDoctorPerformanceSummary;
}): AdminDoctorListItem {
  const readiness = deriveDoctorReadiness(
    params.profile,
    params.specializationNames,
  );
  const performance =
    params.performance ?? buildEmptyDoctorPerformanceSummary();

  return {
    user_id: params.profile.user_id,
    full_name: params.fullName,
    slug: params.profile.slug,
    license_number: params.profile.license_number,
    verification_status: params.profile.verification_status,
    is_accepting_patients: params.profile.is_accepting_patients,
    terminated: !params.profile.is_accepting_patients,
    admin_review_reason: params.profile.admin_review_reason,
    specialization_names: params.specializationNames,
    readiness,
    notes_missing_count: performance.notes_missing_count,
    overdue_follow_ups_count: performance.overdue_follow_ups_count,
    fee_amount: params.profile.fee_amount,
    fee_currency: params.profile.fee_currency,
  };
}

async function buildAdminDoctorRecords(
  doctorProfiles: RawDoctorProfile[],
): Promise<AdminDoctorRecord[]> {
  const doctorUserIds = doctorProfiles.map((entry) => entry.user_id);
  const [profiles, specializationsByDoctor, performanceMap] = await Promise.all(
    [
      getProfiles(doctorUserIds),
      getDoctorSpecializationNames(doctorUserIds),
      buildDoctorPerformanceMap(doctorUserIds),
    ],
  );

  return doctorProfiles.map((entry) =>
    toAdminDoctorRecord({
      profile: entry,
      fullName: profiles.get(entry.user_id)?.full_name?.trim() || "Doctor",
      specializationNames: specializationsByDoctor.get(entry.user_id) ?? [],
      performance: performanceMap.get(entry.user_id),
    }),
  );
}

async function buildAdminDoctorListItems(
  doctorProfiles: RawDoctorProfile[],
): Promise<AdminDoctorListItem[]> {
  const doctorUserIds = doctorProfiles.map((entry) => entry.user_id);
  const [profiles, specializationsByDoctor, performanceMap] = await Promise.all(
    [
      getProfiles(doctorUserIds),
      getDoctorSpecializationNames(doctorUserIds),
      buildDoctorPerformanceMap(doctorUserIds),
    ],
  );

  return doctorProfiles.map((entry) =>
    toAdminDoctorListItem({
      profile: entry,
      fullName: profiles.get(entry.user_id)?.full_name?.trim() || "Doctor",
      specializationNames: specializationsByDoctor.get(entry.user_id) ?? [],
      performance: performanceMap.get(entry.user_id),
    }),
  );
}

async function buildAdminDoctors(): Promise<AdminDoctorRecord[]> {
  const doctorProfiles = await getDoctorProfiles();
  return buildAdminDoctorRecords(doctorProfiles);
}

export async function listAdminDoctors(): Promise<AdminDoctorRecord[]> {
  const cached = unstable_cache(
    async () => buildAdminDoctors(),
    ["admin-doctors"],
    {
      revalidate: ADMIN_WORKSPACE_REVALIDATE_SECONDS,
      tags: [ADMIN_WORKSPACE_CACHE_TAG],
    },
  );

  return cached();
}

export async function listAdminDoctorList(params: {
  status: AdminDoctorView;
  search: string;
  page: number;
  limit: number;
}): Promise<{
  items: AdminDoctorListItem[];
  summary: Record<AdminDoctorView, number>;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  status: AdminDoctorView;
  search: string;
}> {
  const normalizedSearch = params.search.trim().toLowerCase();
  const currentPage = Math.max(1, params.page);
  const currentLimit = Math.max(1, Math.min(params.limit, 50));

  const cached = unstable_cache(
    async () => {
      const summary = await getAdminDoctorSummaryCounts();

      if (!normalizedSearch) {
        const doctorProfiles = await getDoctorProfiles({
          status: params.status === "all" ? undefined : params.status,
          page: currentPage,
          limit: currentLimit,
        });
        const items = await buildAdminDoctorListItems(doctorProfiles);
        const total =
          params.status === "all" ? summary.all : summary[params.status];

        return {
          items,
          summary,
          page: currentPage,
          limit: currentLimit,
          total,
          has_more: currentPage * currentLimit < total,
          status: params.status,
          search: "",
        };
      }

      const doctorProfiles = await getDoctorProfiles({
        status: params.status === "all" ? undefined : params.status,
      });
      const doctorUserIds = doctorProfiles.map((entry) => entry.user_id);
      const [profiles, specializationsByDoctor] = await Promise.all([
        getProfiles(doctorUserIds),
        getDoctorSpecializationNames(doctorUserIds),
      ]);

      const matchingProfiles = doctorProfiles.filter((entry) =>
        [
          profiles.get(entry.user_id)?.full_name ?? "",
          entry.slug,
          entry.license_number,
          entry.verification_status,
          ...(specializationsByDoctor.get(entry.user_id) ?? []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch),
      );

      const total = matchingProfiles.length;
      const pagedProfiles = matchingProfiles.slice(
        (currentPage - 1) * currentLimit,
        currentPage * currentLimit,
      );
      const items = await buildAdminDoctorListItems(pagedProfiles);

      return {
        items,
        summary,
        page: currentPage,
        limit: currentLimit,
        total,
        has_more: currentPage * currentLimit < total,
        status: params.status,
        search: params.search.trim(),
      };
    },
    [
      "admin-doctor-list",
      params.status,
      normalizedSearch || "__all__",
      String(currentPage),
      String(currentLimit),
    ],
    {
      revalidate: ADMIN_WORKSPACE_REVALIDATE_SECONDS,
      tags: [ADMIN_WORKSPACE_CACHE_TAG],
    },
  );

  return cached();
}

export async function getAdminDoctorDetail(
  doctorUserId: string,
): Promise<AdminDoctorDetail> {
  const [doctorProfiles, slotsByDoctor, notes, recentActions] =
    await Promise.all([
      getDoctorProfiles({ doctorUserIds: [doctorUserId] }),
      getFutureAvailabilitySlots([doctorUserId], 6),
      listAdminNotes({ entityType: "doctor", entityId: doctorUserId }),
      listAdminActions({ entityType: "doctor", entityId: doctorUserId }),
    ]);

  if (doctorProfiles.length === 0) {
    throw new Error("doctor_user_id was not found.");
  }

  const [doctor] = await buildAdminDoctorRecords(doctorProfiles);

  return {
    doctor,
    available_slots: (slotsByDoctor.get(doctorUserId) ?? []).map((slot) => ({
      id: slot.id,
      starts_at: slot.starts_at,
      ends_at: slot.ends_at,
      mode: slot.mode,
      location_label: slot.location_label,
    })),
    notes,
    recent_actions: recentActions.slice(0, 12),
  };
}

export async function mutateAdminDoctor(
  params: AdminDoctorMutationParams,
): Promise<void> {
  const normalizedReason = params.reason?.trim() ?? null;
  const doctorProfileLookup = await getProfiles([params.doctorUserId]);
  const doctorName =
    doctorProfileLookup.get(params.doctorUserId)?.full_name?.trim() || "Doctor";

  if (
    (params.action === "terminate" || params.action === "restore") &&
    !normalizedReason
  ) {
    throw new Error("A reason is required for this admin action.");
  }

  if (params.verificationStatus === "rejected" && !normalizedReason) {
    throw new Error("A reason is required when rejecting a doctor.");
  }

  if (params.action === "terminate") {
    const reviewTimestamp = new Date().toISOString();

    await terminateDoctorProfile({
      doctorUserId: params.doctorUserId,
    });

    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: "doctor_terminated",
      entityType: "doctor",
      entityId: params.doctorUserId,
      targetUserId: params.doctorUserId,
      reason: normalizedReason,
    });

    await upsertAdminCase({
      adminUserId: params.adminUserId,
      entityType: "doctor",
      entityId: params.doctorUserId,
      queueType: "doctor_review",
      status: "open",
      priority: "high",
    });

    try {
      await queueDoctorReviewOutcomeNotification({
        templateKey: "doctor_access_terminated",
        doctorUserId: params.doctorUserId,
        doctorName,
        reason: normalizedReason,
        reviewTimestamp,
      });
    } catch (notificationError) {
      console.error("Failed to queue doctor terminated notification.", {
        doctorUserId: params.doctorUserId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
      });
    }

    return;
  }

  if (params.action === "restore") {
    const reviewTimestamp = new Date().toISOString();

    await restoreDoctorProfile({
      doctorUserId: params.doctorUserId,
    });

    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: "doctor_restored",
      entityType: "doctor",
      entityId: params.doctorUserId,
      targetUserId: params.doctorUserId,
      reason: normalizedReason,
    });

    try {
      await queueDoctorReviewOutcomeNotification({
        templateKey: "doctor_access_restored",
        doctorUserId: params.doctorUserId,
        doctorName,
        reason: normalizedReason,
        reviewTimestamp,
      });
    } catch (notificationError) {
      console.error("Failed to queue doctor restored notification.", {
        doctorUserId: params.doctorUserId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
      });
    }

    return;
  }

  if (!params.verificationStatus) {
    throw new Error("verification_status is required.");
  }

  const reviewTimestamp = new Date().toISOString();

  await updateDoctorVerificationStatus({
    doctorUserId: params.doctorUserId,
    verificationStatus: params.verificationStatus,
  });

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .update({
          admin_review_reason:
            params.verificationStatus === "rejected" ? normalizedReason : null,
          admin_reviewed_by: params.adminUserId,
          admin_reviewed_at: reviewTimestamp,
        })
        .eq("user_id", params.doctorUserId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to save doctor review metadata.");
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: `doctor_${params.verificationStatus}`,
    entityType: "doctor",
    entityId: params.doctorUserId,
    targetUserId: params.doctorUserId,
    reason: normalizedReason,
  });

  await upsertAdminCase({
    adminUserId: params.adminUserId,
    entityType: "doctor",
    entityId: params.doctorUserId,
    queueType: "doctor_review",
    status: params.verificationStatus === "verified" ? "resolved" : "open",
    priority: params.verificationStatus === "rejected" ? "high" : "medium",
  });

  if (
    params.verificationStatus === "verified" ||
    params.verificationStatus === "rejected"
  ) {
    try {
      await queueDoctorReviewOutcomeNotification({
        templateKey:
          params.verificationStatus === "verified"
            ? "doctor_review_approved"
            : "doctor_review_changes_requested",
        doctorUserId: params.doctorUserId,
        doctorName,
        reason: normalizedReason,
        reviewTimestamp,
      });
    } catch (notificationError) {
      console.error("Failed to queue doctor review outcome notification.", {
        doctorUserId: params.doctorUserId,
        verificationStatus: params.verificationStatus,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
      });
    }
  }
}

async function buildPatientRiskMap(): Promise<
  Map<string, AdminPatientRiskItem>
> {
  const [
    appointments,
    followUpTasks,
    careStatuses,
    assessmentSessions,
    chatSessions,
    baseCases,
  ] = await Promise.all([
    getAllAppointments(),
    getFollowUpTasks(),
    getCareStatuses(),
    getAssessmentSessions(),
    getChatSessions(),
    listAdminCases({ queueType: "patient_risk" }),
  ]);

  const chatMessages = await getChatMessages(
    chatSessions.map((entry) => entry.id),
  );
  const patientUserIds = [
    ...new Set([
      ...appointments.map((entry) => entry.patient_user_id),
      ...followUpTasks.map((entry) => entry.patient_user_id),
      ...careStatuses.map((entry) => entry.patient_user_id),
      ...assessmentSessions.map((entry) => entry.patient_user_id),
      ...chatSessions.map((entry) => entry.patient_user_id),
    ]),
  ];

  const [profiles, authUsers, consultationProfiles] = await Promise.all([
    getProfiles(patientUserIds),
    getAuthUsers(patientUserIds),
    getPatientConsultationProfiles(patientUserIds),
  ]);

  const latestAssessmentByPatient = new Map<
    string,
    {
      latest_summary: string | null;
      latest_timestamp: string | null;
      latest_signals: AssessmentSignalSnapshot | null;
      previous_signals: AssessmentSignalSnapshot | null;
    }
  >();

  const assessmentSessionsByPatient = new Map<string, RawAssessmentSession[]>();

  for (const session of assessmentSessions) {
    const current =
      assessmentSessionsByPatient.get(session.patient_user_id) ?? [];
    current.push(session);
    assessmentSessionsByPatient.set(session.patient_user_id, current);
  }

  const orderedAssessmentSessionsByPatient = new Map<
    string,
    RawAssessmentSession[]
  >();
  const relevantAssessmentSessionIds: string[] = [];

  for (const [
    patientUserId,
    sessions,
  ] of assessmentSessionsByPatient.entries()) {
    const orderedSessions = [...sessions].sort(
      (left, right) =>
        getTimestampMs(right.completed_at ?? right.last_activity_at) -
        getTimestampMs(left.completed_at ?? left.last_activity_at),
    );
    orderedAssessmentSessionsByPatient.set(patientUserId, orderedSessions);

    const latest = orderedSessions[0];
    const previous = orderedSessions[1];

    if (!latest) {
      continue;
    }

    relevantAssessmentSessionIds.push(latest.id);

    if (previous) {
      relevantAssessmentSessionIds.push(previous.id);
    }
  }

  const assessmentAnswersBySessionId = await fetchAssessmentAnswersBatch(
    relevantAssessmentSessionIds,
  );

  for (const [
    patientUserId,
    orderedSessions,
  ] of orderedAssessmentSessionsByPatient.entries()) {
    const latest = orderedSessions[0];
    const previous = orderedSessions[1];

    if (!latest) {
      continue;
    }

    const latestAnswers = assessmentAnswersBySessionId.get(latest.id) ?? [];
    const previousAnswers = previous
      ? (assessmentAnswersBySessionId.get(previous.id) ?? [])
      : [];

    latestAssessmentByPatient.set(patientUserId, {
      latest_summary: buildAssessmentSummary(latestAnswers),
      latest_timestamp:
        latest.completed_at ??
        latest.last_activity_at ??
        latest.started_at ??
        null,
      latest_signals: extractAssessmentSignals(latestAnswers),
      previous_signals:
        previousAnswers.length > 0
          ? extractAssessmentSignals(previousAnswers)
          : null,
    });
  }

  const latestChatByPatient = new Map<
    string,
    {
      latest_chat_severity: string | null;
      latest_chat_escalation: boolean;
      latest_chat_at: string | null;
    }
  >();

  const messagesBySessionId = new Map<string, RawChatMessage[]>();

  for (const message of chatMessages) {
    const current = messagesBySessionId.get(message.chat_session_id) ?? [];
    current.push(message);
    messagesBySessionId.set(message.chat_session_id, current);
  }

  for (const session of chatSessions) {
    if (latestChatByPatient.has(session.patient_user_id)) {
      continue;
    }

    const assistantMessage = (messagesBySessionId.get(session.id) ?? []).find(
      (entry) => entry.sender_role === "assistant",
    );

    latestChatByPatient.set(session.patient_user_id, {
      latest_chat_severity: assistantMessage?.risk_level ?? null,
      latest_chat_escalation: Boolean(assistantMessage?.escalation_recommended),
      latest_chat_at:
        assistantMessage?.created_at ??
        session.last_message_at ??
        session.created_at,
    });
  }

  const latestCareStatusByPatient = new Map<string, RawCareStatus>();
  for (const status of careStatuses) {
    if (!latestCareStatusByPatient.has(status.patient_user_id)) {
      latestCareStatusByPatient.set(status.patient_user_id, status);
    }
  }

  const dueFollowUpCountByPatient = new Map<string, number>();
  for (const task of followUpTasks) {
    if (task.status !== "open" || !isPastDue(task.due_at)) {
      continue;
    }

    dueFollowUpCountByPatient.set(
      task.patient_user_id,
      (dueFollowUpCountByPatient.get(task.patient_user_id) ?? 0) + 1,
    );
  }

  const noShowCountByPatient = new Map<string, number>();
  const lastAppointmentByPatient = new Map<string, RawAppointment>();

  for (const appointment of appointments) {
    if (appointment.status === "no_show") {
      noShowCountByPatient.set(
        appointment.patient_user_id,
        (noShowCountByPatient.get(appointment.patient_user_id) ?? 0) + 1,
      );
    }

    if (!lastAppointmentByPatient.has(appointment.patient_user_id)) {
      lastAppointmentByPatient.set(appointment.patient_user_id, appointment);
    }
  }

  const casesByPatientId = new Map(
    baseCases
      .filter((entry) => entry.entity_type === "patient")
      .map((entry) => [entry.entity_id, entry]),
  );

  const items = new Map<string, AdminPatientRiskItem>();

  for (const patientUserId of patientUserIds) {
    const profile = profiles.get(patientUserId);
    const authUser = authUsers.get(patientUserId);
    const consultationProfile = consultationProfiles.get(patientUserId);
    const assessment = latestAssessmentByPatient.get(patientUserId);
    const chat = latestChatByPatient.get(patientUserId);
    const careStatus = latestCareStatusByPatient.get(patientUserId);
    const dueFollowUpCount = dueFollowUpCountByPatient.get(patientUserId) ?? 0;
    const noShowAppointmentsCount =
      noShowCountByPatient.get(patientUserId) ?? 0;
    const lastAppointment = lastAppointmentByPatient.get(patientUserId);
    const riskReasons: string[] = [];

    if (chat?.latest_chat_escalation) {
      riskReasons.push("Saheli recommended escalation to a doctor.");
    }

    if (isHighSeverityChat(chat?.latest_chat_severity)) {
      riskReasons.push("Latest support chat is marked high severity.");
    }

    if (careStatus?.care_status === "high_attention") {
      riskReasons.push("Doctor care status is marked high attention.");
    }

    if (dueFollowUpCount > 0) {
      riskReasons.push(
        `${formatCountLabel(dueFollowUpCount, "overdue follow-up")} need attention.`,
      );
    }

    if (isPastDue(careStatus?.next_review_due_at)) {
      riskReasons.push("Patient review date is overdue.");
    }

    if (noShowAppointmentsCount > 0) {
      riskReasons.push(
        `${formatCountLabel(noShowAppointmentsCount, "no-show consultation")} recorded.`,
      );
    }

    const assessmentTrend = deriveAssessmentTrend(
      assessment?.latest_signals ?? null,
      assessment?.previous_signals ?? null,
    );

    if (assessmentTrend.worsening && assessmentTrend.reason) {
      riskReasons.push(assessmentTrend.reason);
    }

    if (riskReasons.length === 0) {
      continue;
    }

    let priority: AdminCasePriority = "medium";

    if (
      chat?.latest_chat_escalation ||
      isHighSeverityChat(chat?.latest_chat_severity) ||
      careStatus?.care_status === "high_attention"
    ) {
      priority = "urgent";
    } else if (
      dueFollowUpCount > 0 ||
      isPastDue(careStatus?.next_review_due_at) ||
      noShowAppointmentsCount > 0 ||
      assessmentTrend.worsening
    ) {
      priority = "high";
    }

    items.set(patientUserId, {
      patient_user_id: patientUserId,
      patient_name:
        authUser?.full_name?.trim() ||
        profile?.full_name?.trim() ||
        "SheHealy patient",
      patient_email: authUser?.email ?? null,
      patient_age: computeAgeFromDateOfBirth(
        consultationProfile?.date_of_birth ?? null,
      ),
      patient_gender: formatPatientGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe,
      ),
      latest_assessment_summary: assessment?.latest_summary ?? null,
      latest_assessment_at: assessment?.latest_timestamp ?? null,
      latest_chat_severity: chat?.latest_chat_severity ?? null,
      latest_chat_escalation: chat?.latest_chat_escalation ?? false,
      latest_chat_at: chat?.latest_chat_at ?? null,
      care_status: careStatus?.care_status ?? null,
      next_review_due_at: careStatus?.next_review_due_at ?? null,
      due_follow_up_count: dueFollowUpCount,
      no_show_appointments_count: noShowAppointmentsCount,
      last_appointment_at: lastAppointment?.starts_at ?? null,
      risk_reasons: riskReasons,
      priority,
      case_record: casesByPatientId.get(patientUserId) ?? null,
    });
  }

  return items;
}

async function buildAdminPatientRiskItems(): Promise<AdminPatientRiskItem[]> {
  const map = await buildPatientRiskMap();

  return [...map.values()].sort((left, right) => {
    const priorityOrder: Record<AdminCasePriority, number> = {
      urgent: 4,
      high: 3,
      medium: 2,
      low: 1,
    };

    if (priorityOrder[left.priority] !== priorityOrder[right.priority]) {
      return priorityOrder[right.priority] - priorityOrder[left.priority];
    }

    return (
      getTimestampMs(right.latest_chat_at ?? right.latest_assessment_at) -
      getTimestampMs(left.latest_chat_at ?? left.latest_assessment_at)
    );
  });
}

export async function listAdminPatientRiskItems(): Promise<
  AdminPatientRiskItem[]
> {
  const cached = unstable_cache(
    async () => buildAdminPatientRiskItems(),
    ["admin-patient-risk"],
    {
      revalidate: ADMIN_WORKSPACE_REVALIDATE_SECONDS,
      tags: [ADMIN_WORKSPACE_CACHE_TAG],
    },
  );

  return cached();
}

export async function getAdminPatientDetail(
  patientUserId: string,
): Promise<AdminPatientDetail> {
  const riskMap = await buildPatientRiskMap();
  const riskItem = riskMap.get(patientUserId);
  const authUsers = await getAuthUsers([patientUserId]);
  const authUser = authUsers.get(patientUserId) ?? {
    id: patientUserId,
    email: null,
    full_name: null,
  };
  const patientProfile = await getPatientProfileByUserId(patientUserId);
  const profileComplete =
    getPatientConsultationProfileMissingFields({
      full_name: authUser.full_name,
      date_of_birth: patientProfile?.date_of_birth ?? null,
      gender: patientProfile?.gender ?? null,
      gender_self_describe: patientProfile?.gender_self_describe ?? null,
      phone_number: patientProfile?.phone_number ?? null,
    }).length === 0;

  const [dashboard, activity, notes, actions, cases] = await Promise.all([
    getPatientDashboardData({
      userId: patientUserId,
      email: authUser.email,
      fullName: authUser.full_name,
      profileComplete,
    }),
    getPatientActivityFeed({
      userId: patientUserId,
      limit: 12,
      filter: "all",
    }),
    listAdminNotes({ entityType: "patient", entityId: patientUserId }),
    listAdminActions({ entityType: "patient", entityId: patientUserId }),
    listAdminCases({ queueType: "patient_risk" }),
  ]);

  const [appointments, consultationNotes] = await Promise.all([
    getAllAppointments(),
    getConsultationNotes(),
  ]);

  const patientAppointments = appointments
    .filter((entry) => entry.patient_user_id === patientUserId)
    .sort(
      (left, right) =>
        getTimestampMs(right.starts_at) - getTimestampMs(left.starts_at),
    );
  const doctorProfiles = await getProfiles(
    patientAppointments.map((entry) => entry.doctor_user_id),
  );

  const caseRecord =
    cases.find(
      (entry) =>
        entry.entity_type === "patient" && entry.entity_id === patientUserId,
    ) ?? null;

  const missingFields = getPatientConsultationProfileMissingFields({
    full_name: authUser.full_name,
    date_of_birth: patientProfile?.date_of_birth ?? null,
    gender: patientProfile?.gender ?? null,
    gender_self_describe: patientProfile?.gender_self_describe ?? null,
    phone_number: patientProfile?.phone_number ?? null,
  });

  const recentActivity = activity.items.map(
    (entry: PatientDashboardTimelineEvent) => ({
      id: entry.id,
      title: entry.title,
      description: entry.kind.replace(/_/g, " "),
      timestamp: entry.timestamp,
      href: entry.href ?? null,
      kind: entry.kind,
    }),
  );

  return {
    patient: {
      user_id: patientUserId,
      full_name: authUser.full_name?.trim() || "SheHealy patient",
      email: authUser.email,
      profile_complete: profileComplete,
      consultation_profile_missing_fields: missingFields,
      age:
        riskItem?.patient_age ??
        computeAgeFromDateOfBirth(patientProfile?.date_of_birth ?? null),
      gender:
        riskItem?.patient_gender ??
        formatPatientGenderLabel(
          patientProfile?.gender,
          patientProfile?.gender_self_describe,
        ),
      phone_number: patientProfile?.phone_number?.trim() || null,
      latest_assessment_summary: riskItem?.latest_assessment_summary ?? null,
      latest_assessment_at: riskItem?.latest_assessment_at ?? null,
      latest_chat_severity: riskItem?.latest_chat_severity ?? null,
      latest_chat_escalation: riskItem?.latest_chat_escalation ?? false,
      latest_chat_at: riskItem?.latest_chat_at ?? null,
      care_status: riskItem?.care_status ?? null,
      next_review_due_at: riskItem?.next_review_due_at ?? null,
      due_follow_up_count: riskItem?.due_follow_up_count ?? 0,
      no_show_appointments_count: riskItem?.no_show_appointments_count ?? 0,
      risk_reasons: riskItem?.risk_reasons ?? [],
      priority: riskItem?.priority ?? "medium",
    },
    case_record: caseRecord,
    dashboard: {
      assessments: dashboard.counts.assessments,
      chats: dashboard.counts.chats,
      appointments: dashboard.counts.appointments,
      upcoming_appointments: dashboard.counts.upcoming_appointments,
      past_appointments: dashboard.counts.past_appointments,
    },
    consultations: patientAppointments.map((appointment) => ({
      appointment_id: appointment.id,
      doctor_name:
        doctorProfiles.get(appointment.doctor_user_id)?.full_name?.trim() ||
        "SheHealy doctor",
      starts_at: appointment.starts_at,
      status: appointment.status,
      consultation_mode: appointment.mode,
      has_consultation_note: hasStructuredConsultationNote(
        consultationNotes.get(appointment.id),
      ),
      href: `/admin/appointments/${appointment.id}`,
    })),
    recent_activity: recentActivity,
    notes,
    recent_actions: actions.slice(0, 12),
  };
}

async function buildAppointmentQueueItems(
  appointmentIdFilter?: string,
): Promise<AdminAppointmentQueueItem[]> {
  const [appointments, notesByAppointmentId, doctorProfiles, appointmentCases] =
    await Promise.all([
      getAllAppointments(),
      getConsultationNotes(),
      listAdminDoctors(),
      listAdminCases({ queueType: "appointment_exception" }),
    ]);

  const relevantAppointments = appointmentIdFilter
    ? appointments.filter((entry) => entry.id === appointmentIdFilter)
    : appointments;

  const patientUserIds = relevantAppointments.map(
    (entry) => entry.patient_user_id,
  );
  const doctorUserIds = relevantAppointments.map(
    (entry) => entry.doctor_user_id,
  );
  const [patientAuthUsers, patientNameProfiles, doctorNameProfiles] =
    await Promise.all([
      getAuthUsers(patientUserIds),
      getProfiles(patientUserIds),
      getProfiles(doctorUserIds),
    ]);

  const doctorById = new Map(
    doctorProfiles.map((entry) => [entry.user_id, entry]),
  );
  const caseByAppointmentId = new Map(
    appointmentCases
      .filter((entry) => entry.entity_type === "appointment")
      .map((entry) => [entry.entity_id, entry]),
  );

  const items: AdminAppointmentQueueItem[] = [];

  for (const appointment of relevantAppointments) {
    const issues: AdminAppointmentIssue[] = [];
    const doctor = doctorById.get(appointment.doctor_user_id);
    const note = notesByAppointmentId.get(appointment.id);

    if (appointment.status === "cancelled") {
      issues.push("cancelled");
    }

    if (appointment.status === "no_show") {
      issues.push("no_show");
    }

    if (!appointment.slot_id || !appointment.doctor_user_id) {
      issues.push("unassigned");
    }

    if (
      doctor &&
      (doctor.terminated ||
        doctor.verification_status !== "verified" ||
        !doctor.is_accepting_patients)
    ) {
      issues.push("needs_reassignment");
    }

    if (
      appointment.status === "completed" &&
      !hasStructuredConsultationNote(note)
    ) {
      issues.push("needs_note_follow_through");
    }

    if (issues.length === 0 && !appointmentIdFilter) {
      continue;
    }

    const patientAuth = patientAuthUsers.get(appointment.patient_user_id);
    const patientProfile = patientNameProfiles.get(appointment.patient_user_id);
    const doctorProfile = doctorNameProfiles.get(appointment.doctor_user_id);

    const issueSummary =
      issues.length > 0
        ? issues.join(" • ").replace(/_/g, " ")
        : "No current exception detected";

    items.push({
      appointment_id: appointment.id,
      patient_user_id: appointment.patient_user_id,
      patient_name:
        patientAuth?.full_name?.trim() ||
        patientProfile?.full_name?.trim() ||
        "SheHealy patient",
      patient_email: patientAuth?.email ?? null,
      doctor_user_id: appointment.doctor_user_id,
      doctor_name:
        doctorProfile?.full_name?.trim() ||
        doctor?.full_name ||
        "SheHealy doctor",
      doctor_slug: doctor?.slug ?? null,
      starts_at: appointment.starts_at,
      ends_at: appointment.ends_at,
      consultation_mode: appointment.mode,
      status: appointment.status,
      booking_notes: appointment.booking_notes,
      issue_types: issues,
      issue_summary: issueSummary,
      case_record: caseByAppointmentId.get(appointment.id) ?? null,
    });
  }

  return items.sort(
    (left, right) =>
      getTimestampMs(right.starts_at) - getTimestampMs(left.starts_at),
  );
}

export async function listAdminAppointments(): Promise<
  AdminAppointmentQueueItem[]
> {
  const cached = unstable_cache(
    async () => buildAppointmentQueueItems(),
    ["admin-appointments"],
    {
      revalidate: ADMIN_WORKSPACE_REVALIDATE_SECONDS,
      tags: [ADMIN_WORKSPACE_CACHE_TAG],
    },
  );

  return cached();
}

export async function getAdminAppointmentDetail(
  appointmentId: string,
): Promise<AdminAppointmentDetail> {
  const doctors = await listAdminDoctors();
  const eligibleDoctorIds = doctors
    .filter(
      (entry) =>
        entry.verification_status === "verified" && entry.is_accepting_patients,
    )
    .map((entry) => entry.user_id);

  const [items, notes, actions, slotsByDoctor, consultationNotes] =
    await Promise.all([
      buildAppointmentQueueItems(appointmentId),
      listAdminNotes({ entityType: "appointment", entityId: appointmentId }),
      listAdminActions({ entityType: "appointment", entityId: appointmentId }),
      getFutureAvailabilitySlots(eligibleDoctorIds, 4),
      getConsultationNotes(),
    ]);

  const appointment = items[0];

  if (!appointment) {
    throw new Error("appointment_id was not found.");
  }

  const eligibleDoctors = doctors
    .filter(
      (entry) =>
        entry.verification_status === "verified" && entry.is_accepting_patients,
    )
    .map((doctor) => ({
      user_id: doctor.user_id,
      full_name: doctor.full_name,
      slug: doctor.slug,
      verification_status: doctor.verification_status,
      is_accepting_patients: doctor.is_accepting_patients,
      available_slots: (slotsByDoctor.get(doctor.user_id) ?? []).map(
        (slot) => ({
          id: slot.id,
          starts_at: slot.starts_at,
          ends_at: slot.ends_at,
          mode: slot.mode,
        }),
      ),
    }))
    .filter(
      (doctor) =>
        doctor.available_slots.length > 0 ||
        doctor.user_id === appointment.doctor_user_id,
    );

  const note = consultationNotes.get(appointmentId);

  return {
    appointment: {
      ...appointment,
      consultation_note: note
        ? {
            note_text: note.note_text,
            prescription_text: note.prescription_text,
            follow_up_plan: note.follow_up_plan,
            updated_at: note.updated_at,
          }
        : null,
    },
    eligible_doctors: eligibleDoctors,
    notes,
    recent_actions: actions.slice(0, 16),
  };
}

export async function mutateAdminAppointment(params: {
  adminUserId: string;
  appointmentId: string;
  mutation: AdminAppointmentMutationRequest;
}): Promise<void> {
  const status = params.mutation.status;
  const reason = params.mutation.reason?.trim() ?? null;

  if (!status) {
    throw new Error("status is required.");
  }

  if (!reason) {
    throw new Error("A reason is required for appointment changes.");
  }

  const appointments = await getAllAppointments();
  const appointment = appointments.find(
    (entry) => entry.id === params.appointmentId,
  );

  if (!appointment) {
    throw new Error("appointment_id was not found.");
  }

  const doctorProfiles = await getProfiles([appointment.doctor_user_id]);
  const doctorName =
    doctorProfiles.get(appointment.doctor_user_id)?.full_name?.trim() ||
    "SheHealy doctor";
  const patientProfiles = await getProfiles([appointment.patient_user_id]);
  const patientName =
    patientProfiles.get(appointment.patient_user_id)?.full_name?.trim() ||
    "SheHealy patient";

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .update({
          status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.appointmentId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update the appointment.");
  }

  if (status === "cancelled" && appointment.slot_id) {
    await withTimeout(
      (async () =>
        supabaseServer
          .from("doctor_availability_slots")
          .update({ status: "available" })
          .eq("id", appointment.slot_id)
          .eq("doctor_user_id", appointment.doctor_user_id))(),
      8000,
    );
  }

  if (
    (status === "requested" || status === "confirmed") &&
    appointment.slot_id
  ) {
    await withTimeout(
      (async () =>
        supabaseServer
          .from("doctor_availability_slots")
          .update({ status: "booked" })
          .eq("id", appointment.slot_id)
          .eq("doctor_user_id", appointment.doctor_user_id))(),
      8000,
    );
  }

  invalidateDoctorWorkspaceCache(appointment.doctor_user_id);

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: "appointment_status_updated",
    entityType: "appointment",
    entityId: params.appointmentId,
    targetUserId: appointment.patient_user_id,
    reason,
    metadata: {
      previous_status: appointment.status,
      next_status: status,
    },
  });

  await upsertAdminCase({
    adminUserId: params.adminUserId,
    entityType: "appointment",
    entityId: params.appointmentId,
    queueType: "appointment_exception",
    status: ["cancelled", "no_show"].includes(status) ? "open" : "in_progress",
    priority: status === "no_show" ? "high" : "medium",
  });

  try {
    await queueAppointmentStatusChangedNotification({
      appointmentId: params.appointmentId,
      patientUserId: appointment.patient_user_id,
      doctorName,
      startsAt: appointment.starts_at,
      consultationMode: appointment.mode,
      previousStatus: appointment.status,
      nextStatus: status,
    });
    await queueDoctorAppointmentStatusChangedNotification({
      appointmentId: params.appointmentId,
      doctorUserId: appointment.doctor_user_id,
      patientUserId: appointment.patient_user_id,
      doctorName,
      patientName,
      startsAt: appointment.starts_at,
      consultationMode: appointment.mode,
      previousStatus: appointment.status,
      nextStatus: status,
    });
  } catch (notificationError) {
    console.error("Failed to queue admin appointment status notification.", {
      appointmentId: params.appointmentId,
      error:
        notificationError instanceof Error
          ? notificationError.message
          : "Unknown notification error.",
    });
  }
}

export async function reassignAdminAppointment(
  params: AdminAppointmentReassignParams,
): Promise<void> {
  const appointments = await getAllAppointments();
  const appointment = appointments.find(
    (entry) => entry.id === params.appointmentId,
  );

  if (!appointment) {
    throw new Error("appointment_id was not found.");
  }

  const { data: targetSlot, error: targetSlotError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .select("id, doctor_user_id, starts_at, ends_at, mode, status")
        .eq("id", params.slotId)
        .eq("doctor_user_id", params.doctorUserId)
        .maybeSingle<{
          id: string;
          doctor_user_id: string;
          starts_at: string;
          ends_at: string;
          mode: DoctorConsultationMode;
          status: string | null;
        }>())(),
    8000,
  );

  if (targetSlotError) {
    throw new Error(
      targetSlotError.message || "Failed to load the target slot.",
    );
  }

  if (!targetSlot || targetSlot.status !== "available") {
    throw new Error("The selected slot is no longer available.");
  }

  if (appointment.slot_id && appointment.slot_id !== targetSlot.id) {
    await withTimeout(
      (async () =>
        supabaseServer
          .from("doctor_availability_slots")
          .update({ status: "available" })
          .eq("id", appointment.slot_id)
          .eq("doctor_user_id", appointment.doctor_user_id))(),
      8000,
    );
  }

  const { error: updateError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .update({
          doctor_user_id: targetSlot.doctor_user_id,
          slot_id: targetSlot.id,
          starts_at: targetSlot.starts_at,
          ends_at: targetSlot.ends_at,
          mode: targetSlot.mode,
          status: "requested",
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.appointmentId))(),
    8000,
  );

  if (updateError) {
    throw new Error(
      updateError.message || "Failed to reassign the appointment.",
    );
  }

  await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .update({ status: "booked" })
        .eq("id", targetSlot.id)
        .eq("doctor_user_id", targetSlot.doctor_user_id))(),
    8000,
  );

  invalidateDoctorWorkspaceCache(appointment.doctor_user_id);
  invalidateDoctorWorkspaceCache(targetSlot.doctor_user_id);

  const rescheduleProfiles = await getProfiles([
    appointment.patient_user_id,
    targetSlot.doctor_user_id,
  ]);
  const patientName =
    rescheduleProfiles.get(appointment.patient_user_id)?.full_name?.trim() ||
    "SheHealy patient";
  const doctorName =
    rescheduleProfiles.get(targetSlot.doctor_user_id)?.full_name?.trim() ||
    "SheHealy doctor";

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: "appointment_reassigned",
    entityType: "appointment",
    entityId: params.appointmentId,
    targetUserId: appointment.patient_user_id,
    reason: params.reason,
    metadata: {
      previous_doctor_user_id: appointment.doctor_user_id,
      previous_slot_id: appointment.slot_id,
      next_doctor_user_id: targetSlot.doctor_user_id,
      next_slot_id: targetSlot.id,
    },
  });

  await upsertAdminCase({
    adminUserId: params.adminUserId,
    entityType: "appointment",
    entityId: params.appointmentId,
    queueType: "appointment_exception",
    status: "in_progress",
    priority: "medium",
  });

  try {
    await queueAppointmentRescheduledNotifications({
      appointmentId: params.appointmentId,
      patientUserId: appointment.patient_user_id,
      doctorUserId: targetSlot.doctor_user_id,
      patientName,
      doctorName,
      previousStartsAt: appointment.starts_at,
      nextStartsAt: targetSlot.starts_at,
      consultationMode: targetSlot.mode,
    });
  } catch (notificationError) {
    console.error("Failed to queue appointment rescheduled notifications.", {
      appointmentId: params.appointmentId,
      error:
        notificationError instanceof Error
          ? notificationError.message
          : "Unknown notification error.",
    });
  }
}

async function buildAdminDashboard(): Promise<AdminDashboardResponse> {
  const [
    doctors,
    patientRiskItems,
    appointmentItems,
    followUpTasks,
    appointments,
    notesByAppointmentId,
  ] = await Promise.all([
    listAdminDoctors(),
    listAdminPatientRiskItems(),
    listAdminAppointments(),
    getFollowUpTasks(),
    getAllAppointments(),
    getConsultationNotes(),
  ]);

  const pendingDoctors = doctors.filter(
    (entry) => !entry.terminated && entry.verification_status === "pending",
  );
  const visibleDoctors = doctors.filter(
    (entry) =>
      !entry.terminated &&
      entry.verification_status === "verified" &&
      entry.is_accepting_patients &&
      entry.readiness.ready_for_directory,
  );
  const overdueFollowUps = followUpTasks.filter(
    (entry) => entry.status === "open" && isPastDue(entry.due_at),
  );
  const notesMissingCount = appointments.filter(
    (entry) =>
      entry.status === "completed" &&
      !hasStructuredConsultationNote(notesByAppointmentId.get(entry.id)),
  ).length;

  const metrics = [
    {
      id: "pending_doctors",
      label: "Pending doctor reviews",
      value: pendingDoctors.length,
      meta: "Profiles waiting for approve or reject decisions.",
      href: "/admin/doctors?view=pending",
    },
    {
      id: "visible_doctors",
      label: "Visible doctors",
      value: visibleDoctors.length,
      meta: "Verified and directory-ready doctors accepting patients.",
      href: "/admin/doctors?view=verified",
    },
    {
      id: "high_risk_patients",
      label: "High-risk patients",
      value: patientRiskItems.filter((entry) =>
        ["high", "urgent"].includes(entry.priority),
      ).length,
      meta: "Patients currently needing admin supervision or intervention.",
      href: "/admin/patients?view=high",
    },
    {
      id: "overdue_follow_ups",
      label: "Overdue follow-ups",
      value: overdueFollowUps.length,
      meta: "Open follow-up tasks that are past due.",
      href: "/admin/patients",
    },
    {
      id: "appointment_exceptions",
      label: "Appointment exceptions",
      value: appointmentItems.length,
      meta: "Appointments with cancellation, no-show, reassignment, or note issues.",
      href: "/admin/appointments",
    },
    {
      id: "notes_missing",
      label: "Missing consultation notes",
      value: notesMissingCount,
      meta: "Completed appointments still missing structured consultation notes.",
      href: "/admin/appointments?view=needs_note_follow_through",
    },
  ] satisfies AdminDashboardResponse["metrics"];

  const queuePreviews = {
    pending_doctors: pendingDoctors.slice(0, MAX_QUEUE_PREVIEW_ITEMS).map(
      (doctor): AdminQueuePreviewItem => ({
        id: doctor.user_id,
        title: doctor.full_name,
        meta: `${doctor.license_number} • ${doctor.years_experience} years`,
        href: `/admin/doctors/${doctor.user_id}`,
        tone: "attention",
      }),
    ),
    high_risk_patients: patientRiskItems.slice(0, MAX_QUEUE_PREVIEW_ITEMS).map(
      (patient): AdminQueuePreviewItem => ({
        id: patient.patient_user_id,
        title: patient.patient_name,
        meta: patient.risk_reasons[0] ?? "Requires follow-up",
        href: `/admin/patients/${patient.patient_user_id}`,
        tone: patient.priority === "urgent" ? "attention" : "default",
      }),
    ),
    appointment_exceptions: appointmentItems
      .slice(0, MAX_QUEUE_PREVIEW_ITEMS)
      .map(
        (appointment): AdminQueuePreviewItem => ({
          id: appointment.appointment_id,
          title: `${appointment.patient_name} with ${appointment.doctor_name}`,
          meta: appointment.issue_summary,
          href: `/admin/appointments/${appointment.appointment_id}`,
          tone: appointment.issue_types.includes("needs_note_follow_through")
            ? "default"
            : "attention",
        }),
      ),
  };

  return {
    generated_at: new Date().toISOString(),
    metrics,
    queue_previews: queuePreviews,
  };
}

export async function getAdminDashboard(): Promise<AdminDashboardResponse> {
  const cached = unstable_cache(
    async () => buildAdminDashboard(),
    ["admin-dashboard"],
    {
      revalidate: ADMIN_DASHBOARD_REVALIDATE_SECONDS,
      tags: [ADMIN_WORKSPACE_CACHE_TAG],
    },
  );

  return cached();
}

export async function listAdminAuditLogs(
  filter: AdminAuditLogFilter = {},
): Promise<AdminAuditLogListResponse> {
  let actions = await listAdminActions({
    actorId: filter.actor ?? null,
    actionType: filter.action_type ?? null,
  });

  if (filter.entity_type && filter.entity_type !== "all") {
    actions = actions.filter(
      (entry) => entry.entity_type === filter.entity_type,
    );
  }

  const cases = await listAdminCases();

  if (filter.open_only) {
    const openKeys = new Set(
      cases
        .filter((entry) => entry.status !== "resolved")
        .map((entry) => `${entry.entity_type}:${entry.entity_id}`),
    );

    actions = actions.filter((entry) =>
      openKeys.has(`${entry.entity_type}:${entry.entity_id}`),
    );
  }

  const caseMap = new Map<string, AdminCaseRecord>(
    cases.map((entry) => [`${entry.entity_type}:${entry.entity_id}`, entry]),
  );

  const actionsByEntity = new Map<string, AdminActionLogRecord[]>();

  for (const action of actions) {
    const key = `${action.entity_type}:${action.entity_id}`;
    const current = actionsByEntity.get(key) ?? [];
    current.push(action);
    actionsByEntity.set(key, current);
  }

  const doctorIds = [...actionsByEntity.keys()]
    .filter((key) => key.startsWith("doctor:"))
    .map((key) => key.slice("doctor:".length));
  const patientIds = [...actionsByEntity.keys()]
    .filter((key) => key.startsWith("patient:"))
    .map((key) => key.slice("patient:".length));
  const appointmentIds = [...actionsByEntity.keys()]
    .filter((key) => key.startsWith("appointment:"))
    .map((key) => key.slice("appointment:".length));

  const [doctors, patientAuthUsers, patientProfiles, appointments] =
    await Promise.all([
      doctorIds.length > 0 ? listAdminDoctors() : Promise.resolve([]),
      patientIds.length > 0
        ? getAuthUsers(patientIds)
        : Promise.resolve(new Map<string, AuthUserLookup>()),
      patientIds.length > 0
        ? getProfiles(patientIds)
        : Promise.resolve(new Map<string, ProfileRecord>()),
      appointmentIds.length > 0 ? getAllAppointments() : Promise.resolve([]),
    ]);

  const doctorMap = new Map(doctors.map((entry) => [entry.user_id, entry]));
  const relevantAppointments = appointments.filter((entry) =>
    appointmentIds.includes(entry.id),
  );
  const appointmentPatientIds = relevantAppointments.map(
    (entry) => entry.patient_user_id,
  );
  const appointmentDoctorIds = relevantAppointments.map(
    (entry) => entry.doctor_user_id,
  );
  const [
    appointmentPatientAuthUsers,
    appointmentPatientProfiles,
    appointmentDoctorProfiles,
  ] = await Promise.all([
    appointmentPatientIds.length > 0
      ? getAuthUsers(appointmentPatientIds)
      : Promise.resolve(new Map<string, AuthUserLookup>()),
    appointmentPatientIds.length > 0
      ? getProfiles(appointmentPatientIds)
      : Promise.resolve(new Map<string, ProfileRecord>()),
    appointmentDoctorIds.length > 0
      ? getProfiles(appointmentDoctorIds)
      : Promise.resolve(new Map<string, ProfileRecord>()),
  ]);

  const auditCases: AdminAuditCaseItem[] = [...actionsByEntity.entries()]
    .map(([key, entityActions]) => {
      const [entityType, entityId] = key.split(":") as [
        AdminActionLogRecord["entity_type"],
        string,
      ];
      const caseRecord = caseMap.get(key) ?? null;
      const latestActionAt =
        entityActions[0]?.created_at ?? new Date(0).toISOString();

      if (entityType === "doctor") {
        const doctor = doctorMap.get(entityId);

        return {
          id: key,
          entity_type: entityType,
          entity_id: entityId,
          title: doctor?.full_name ?? "SheHealy doctor",
          href: `/admin/doctors/${entityId}`,
          case_record: caseRecord,
          latest_action_at: latestActionAt,
          actions: entityActions,
        };
      }

      if (entityType === "patient") {
        const authUser = patientAuthUsers.get(entityId);
        const profile = patientProfiles.get(entityId);

        return {
          id: key,
          entity_type: entityType,
          entity_id: entityId,
          title:
            authUser?.full_name?.trim() ||
            profile?.full_name?.trim() ||
            "SheHealy patient",
          href: `/admin/patients/${entityId}`,
          case_record: caseRecord,
          latest_action_at: latestActionAt,
          actions: entityActions,
        };
      }

      const appointment = relevantAppointments.find(
        (entry) => entry.id === entityId,
      );
      const patientAuth = appointment
        ? appointmentPatientAuthUsers.get(appointment.patient_user_id)
        : null;
      const patientProfile = appointment
        ? appointmentPatientProfiles.get(appointment.patient_user_id)
        : null;
      const doctorProfile = appointment
        ? appointmentDoctorProfiles.get(appointment.doctor_user_id)
        : null;
      const doctorName =
        (appointment
          ? doctorMap.get(appointment.doctor_user_id)?.full_name
          : null) ??
        doctorProfile?.full_name?.trim() ??
        "SheHealy doctor";
      const patientName =
        patientAuth?.full_name?.trim() ||
        patientProfile?.full_name?.trim() ||
        "SheHealy patient";

      return {
        id: key,
        entity_type: entityType,
        entity_id: entityId,
        title: appointment
          ? `${patientName} with ${doctorName}`
          : "Appointment case",
        href: `/admin/appointments/${entityId}`,
        case_record: caseRecord,
        latest_action_at: latestActionAt,
        actions: entityActions,
      };
    })
    .sort(
      (left, right) =>
        getTimestampMs(right.latest_action_at) -
        getTimestampMs(left.latest_action_at),
    );

  return {
    items: auditCases,
    total_actions: actions.length,
    total_cases: auditCases.length,
  };
}
