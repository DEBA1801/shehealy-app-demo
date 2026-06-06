import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import {
  buildAssessmentSummary,
  fetchAssessmentAnswersBatch,
} from "@/src/shared/lib/assessmentSummary";
import {
  cancelAppointment,
  listAppointmentsPageByUserId,
} from "@/src/shared/lib/appointments";
import { approvePendingAppointmentCancellationRequestForAppointment } from "@/src/shared/lib/appointmentCancellationRequests";
import {
  replayEmailNotificationForAdmin,
  queueUrgentPatientCaseOpenedNotification,
} from "@/src/shared/lib/notifications";
import { getLatestAppointmentPaymentSummaryMap } from "@/src/shared/lib/payments/appointmentPayments";
import { getUserDirectoryEntries } from "@/src/shared/lib/userDirectory";
import {
  getPatientConsultationProfileStatus,
  getPatientProfileByUserId,
  type PatientProfileRecord,
} from "@/src/features/patient/lib/patientAuth";
import {
  buildDefaultPatientAdminControls,
  getEffectivePatientAdminControls,
  type PatientAdminControlsRecord,
} from "@/src/features/patient/lib/patientAdminControls";
import { createPatientProfilePhotoSignedUrl } from "@/src/features/patient/lib/patientPhotos";
import {
  parseAdminRosterEmailBlocklist,
  shouldIncludeAdminPatientRosterAccount,
} from "@/src/features/admin/lib/adminPatientRosterFilters";
import {
  formatAdminPatientDemographics,
  type AdminPatientCaseSummary,
  type AdminPatientConsultationItem,
  type AdminPatientControlsSnapshot,
  type AdminPatientDetail,
  type AdminPatientListItem,
  type AdminPatientMutationAction,
  type AdminPatientNotificationItem,
  type AdminPatientRecord,
  type AdminPatientRiskSignal,
  type AdminPatientView,
} from "@/src/features/admin/lib/adminPatients";
import {
  invalidateAdminWorkspaceCache,
  listAdminActions,
  listAdminNotes,
  logAdminAction,
} from "@/src/features/admin/lib/adminPortal";

type RawPatientProfile = {
  user_id: string;
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  date_of_birth: string | null;
  gender: string | null;
  gender_self_describe: string | null;
  phone_number: string | null;
  photo_path: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type RawAssessmentSession = {
  id: string;
  patient_user_id: string;
  started_at: string;
  last_activity_at: string | null;
  completed_at: string | null;
};

type RawChatSession = {
  id: string;
  patient_user_id: string;
  title: string | null;
  context_summary: string | null;
  created_at: string;
  last_message_at: string | null;
};

type RawChatMessage = {
  id: string;
  chat_session_id: string;
  sender_role: "assistant" | "patient";
  content: string;
  created_at: string;
  risk_level: string | null;
  escalation_recommended: boolean | null;
};

type RawAdminCase = {
  id: string;
  entity_id: string;
  queue_type: "patient_risk";
  status: "open" | "in_progress" | "resolved";
  priority: "low" | "medium" | "high" | "urgent";
  updated_at: string;
};

type RawEmailNotification = {
  id: string;
  recipient_user_id: string | null;
  template_key: string;
  subject: string | null;
  queue_status: string;
  delivery_status: string;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
  to_email: string;
};

type AppointmentRosterSummary = {
  latest_updated_at: string | null;
  upcoming_count: number;
};

type AdminPatientRosterCandidate = Omit<
  AdminPatientListItem,
  | "photo_url"
  | "last_activity_at"
  | "active_chat_count"
  | "upcoming_appointment_count"
  | "failed_notification_count"
> & {
  photo_path: string | null;
};

type LatestChatSignal = Pick<
  RawChatMessage,
  "risk_level" | "escalation_recommended"
>;

const PATIENT_ROSTER_LIMIT_MAX = 50;

function formatMissingField(field: string): string {
  return field
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function toControlsSnapshot(
  controls: PatientAdminControlsRecord,
): AdminPatientControlsSnapshot {
  return {
    access_status: controls.access_status,
    access_reason: controls.access_reason,
    bookings_status: controls.bookings_status,
    bookings_reason: controls.bookings_reason,
    chat_status: controls.chat_status,
    chat_reason: controls.chat_reason,
    manual_review_required: controls.manual_review_required,
    manual_review_reason: controls.manual_review_reason,
    outreach_status: controls.outreach_status,
    outreach_note: controls.outreach_note,
    risk_status: controls.risk_status,
    risk_reason: controls.risk_reason,
    duplicate_status: controls.duplicate_status,
    duplicate_reason: controls.duplicate_reason,
    updated_at: controls.updated_at,
  };
}

async function getPatientProfiles(): Promise<RawPatientProfile[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("patient_profiles")
        .select(
          "user_id, consent_to_ai, consent_to_data_processing, date_of_birth, gender, gender_self_describe, phone_number, photo_path, created_at, updated_at",
        )
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient profiles.");
  }

  return (data ?? []) as RawPatientProfile[];
}

async function getDoctorUserIds(
  patientUserIds: string[],
): Promise<Set<string>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];

  if (uniquePatientUserIds.length === 0) {
    return new Set();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .select("user_id")
        .in("user_id", uniquePatientUserIds))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load doctor accounts.");
  }

  return new Set(
    ((data ?? []) as Array<{ user_id: string | null }>).flatMap((entry) =>
      entry.user_id ? [entry.user_id] : [],
    ),
  );
}

async function getPatientAdminControlsMap(
  patientUserIds: string[],
): Promise<Map<string, PatientAdminControlsRecord>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];

  if (uniquePatientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("patient_admin_controls")
        .select(
          "patient_user_id, access_status, access_reason, access_updated_at, access_updated_by, duplicate_status, duplicate_reason, duplicate_updated_at, duplicate_updated_by, bookings_status, bookings_reason, bookings_updated_at, bookings_updated_by, chat_status, chat_reason, chat_updated_at, chat_updated_by, manual_review_required, manual_review_reason, manual_review_updated_at, manual_review_updated_by, outreach_status, outreach_note, outreach_updated_at, outreach_updated_by, risk_status, risk_reason, risk_updated_at, risk_updated_by, created_at, updated_at",
        )
        .in("patient_user_id", uniquePatientUserIds))(),
    8000,
  );

  if (error) {
    const message =
      `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
    if (
      message.includes(
        "could not find the table 'public.patient_admin_controls'",
      ) ||
      message.includes('relation "patient_admin_controls" does not exist')
    ) {
      return new Map(
        uniquePatientUserIds.map((patientUserId) => [
          patientUserId,
          buildDefaultPatientAdminControls(patientUserId),
        ]),
      );
    }

    throw new Error(error.message || "Failed to load patient admin controls.");
  }

  const result = new Map<string, PatientAdminControlsRecord>();

  for (const row of (data ?? []) as PatientAdminControlsRecord[]) {
    result.set(row.patient_user_id, row);
  }

  for (const patientUserId of uniquePatientUserIds) {
    if (!result.has(patientUserId)) {
      result.set(
        patientUserId,
        buildDefaultPatientAdminControls(patientUserId),
      );
    }
  }

  return result;
}

async function getAssessmentSessionsMap(
  patientUserIds: string[],
): Promise<Map<string, RawAssessmentSession[]>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];

  if (uniquePatientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("assessment_sessions")
        .select(
          "id, patient_user_id, started_at, last_activity_at, completed_at",
        )
        .in("patient_user_id", uniquePatientUserIds)
        .order("last_activity_at", { ascending: false, nullsFirst: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient assessments.");
  }

  const result = new Map<string, RawAssessmentSession[]>();

  for (const row of (data ?? []) as RawAssessmentSession[]) {
    const current = result.get(row.patient_user_id) ?? [];
    current.push(row);
    result.set(row.patient_user_id, current);
  }

  return result;
}

async function getChatSessionsMap(
  patientUserIds: string[],
): Promise<Map<string, RawChatSession[]>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];

  if (uniquePatientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_sessions")
        .select(
          "id, patient_user_id, title, context_summary, created_at, last_message_at",
        )
        .in("patient_user_id", uniquePatientUserIds)
        .order("last_message_at", { ascending: false, nullsFirst: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient chat sessions.");
  }

  const result = new Map<string, RawChatSession[]>();

  for (const row of (data ?? []) as RawChatSession[]) {
    const current = result.get(row.patient_user_id) ?? [];
    current.push(row);
    result.set(row.patient_user_id, current);
  }

  return result;
}

async function getLatestChatMessagesMap(
  chatSessionIds: string[],
): Promise<Map<string, RawChatMessage | null>> {
  const uniqueChatSessionIds = [...new Set(chatSessionIds.filter(Boolean))];

  if (uniqueChatSessionIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_messages")
        .select(
          "id, chat_session_id, sender_role, content, created_at, risk_level, escalation_recommended",
        )
        .in("chat_session_id", uniqueChatSessionIds)
        .eq("sender_role", "assistant")
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient chat messages.");
  }

  const result = new Map<string, RawChatMessage | null>();

  for (const chatSessionId of uniqueChatSessionIds) {
    result.set(chatSessionId, null);
  }

  for (const row of (data ?? []) as RawChatMessage[]) {
    if (!result.get(row.chat_session_id)) {
      result.set(row.chat_session_id, row);
    }
  }

  return result;
}

async function getLatestChatSignalMap(
  patientUserIds: string[],
): Promise<Map<string, LatestChatSignal | null>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];
  const result = new Map<string, LatestChatSignal | null>(
    uniquePatientUserIds.map((patientUserId) => [patientUserId, null]),
  );

  if (uniquePatientUserIds.length === 0) {
    return result;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_sessions")
        .select("id, patient_user_id")
        .in("patient_user_id", uniquePatientUserIds)
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient chat sessions.");
  }

  const latestSessionIdByPatient = new Map<string, string>();

  for (const row of (data ?? []) as Array<{
    id: string | null;
    patient_user_id: string | null;
  }>) {
    if (
      !row.id ||
      !row.patient_user_id ||
      latestSessionIdByPatient.has(row.patient_user_id)
    ) {
      continue;
    }

    latestSessionIdByPatient.set(row.patient_user_id, row.id);
  }

  const latestMessagesBySession = await getLatestChatMessagesMap([
    ...latestSessionIdByPatient.values(),
  ]);

  for (const [patientUserId, chatSessionId] of latestSessionIdByPatient) {
    const message = latestMessagesBySession.get(chatSessionId) ?? null;

    if (!message) {
      continue;
    }

    result.set(patientUserId, {
      risk_level: message.risk_level,
      escalation_recommended: message.escalation_recommended,
    });
  }

  return result;
}

async function getAppointmentsMap(
  patientUserIds: string[],
): Promise<
  Map<string, Awaited<ReturnType<typeof listAppointmentsPageByUserId>>>
> {
  const result = new Map<
    string,
    Awaited<ReturnType<typeof listAppointmentsPageByUserId>>
  >();

  await Promise.all(
    patientUserIds.map(async (patientUserId) => {
      const appointments = await listAppointmentsPageByUserId({
        userId: patientUserId,
        limit: 12,
        offset: 0,
        bucket: "all",
      });
      result.set(patientUserId, appointments);
    }),
  );

  return result;
}

async function getAppointmentRosterSummaryMap(
  patientUserIds: string[],
): Promise<Map<string, AppointmentRosterSummary>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];
  const result = new Map<string, AppointmentRosterSummary>(
    uniquePatientUserIds.map((patientUserId) => [
      patientUserId,
      { latest_updated_at: null, upcoming_count: 0 },
    ]),
  );

  if (uniquePatientUserIds.length === 0) {
    return result;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select("patient_user_id, status, updated_at")
        .in("patient_user_id", uniquePatientUserIds))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load patient appointment summaries.",
    );
  }

  for (const row of (data ?? []) as Array<{
    patient_user_id: string | null;
    status: string | null;
    updated_at: string | null;
  }>) {
    if (!row.patient_user_id) {
      continue;
    }

    const summary = result.get(row.patient_user_id) ?? {
      latest_updated_at: null,
      upcoming_count: 0,
    };

    if (
      row.updated_at &&
      (!summary.latest_updated_at ||
        Date.parse(row.updated_at) > Date.parse(summary.latest_updated_at))
    ) {
      summary.latest_updated_at = row.updated_at;
    }

    if (
      row.status &&
      ["payment_pending", "requested", "confirmed"].includes(row.status)
    ) {
      summary.upcoming_count += 1;
    }

    result.set(row.patient_user_id, summary);
  }

  return result;
}

async function getPatientRiskCasesMap(
  patientUserIds: string[],
): Promise<Map<string, RawAdminCase>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];

  if (uniquePatientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("admin_cases")
        .select("id, entity_id, queue_type, status, priority, updated_at")
        .eq("entity_type", "patient")
        .eq("queue_type", "patient_risk")
        .in("entity_id", uniquePatientUserIds))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient risk cases.");
  }

  return new Map(
    ((data ?? []) as RawAdminCase[]).map((row) => [row.entity_id, row]),
  );
}

async function getPatientNotificationsMap(
  patientUserIds: string[],
): Promise<Map<string, RawEmailNotification[]>> {
  const uniquePatientUserIds = [...new Set(patientUserIds.filter(Boolean))];

  if (uniquePatientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("email_notifications")
        .select(
          "id, recipient_user_id, template_key, subject, queue_status, delivery_status, last_error, created_at, sent_at, to_email",
        )
        .eq("recipient_role", "patient")
        .in("recipient_user_id", uniquePatientUserIds)
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    const message =
      `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
    if (
      message.includes("could not find the table 'public.email_notifications'")
    ) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load patient notifications.");
  }

  const result = new Map<string, RawEmailNotification[]>();

  for (const row of (data ?? []) as RawEmailNotification[]) {
    if (!row.recipient_user_id) {
      continue;
    }

    const current = result.get(row.recipient_user_id) ?? [];
    current.push(row);
    result.set(row.recipient_user_id, current);
  }

  return result;
}

function getLastActivityAt(params: {
  profile: {
    created_at?: string | null;
    updated_at?: string | null;
  };
  assessmentSessions: RawAssessmentSession[];
  chatSessions: RawChatSession[];
  appointments: Awaited<ReturnType<typeof listAppointmentsPageByUserId>>;
  notifications: RawEmailNotification[];
}): string | null {
  const candidates = [
    params.profile.updated_at,
    params.profile.created_at,
    params.assessmentSessions[0]?.last_activity_at ?? null,
    params.chatSessions[0]?.last_message_at ?? null,
    params.appointments[0]?.updated_at ?? null,
    params.notifications[0]?.created_at ?? null,
  ].filter(Boolean) as string[];

  if (candidates.length === 0) {
    return null;
  }

  return (
    candidates.sort((left, right) => Date.parse(right) - Date.parse(left))[0] ??
    null
  );
}

function getRosterLastActivityAt(params: {
  profile: {
    created_at?: string | null;
    updated_at?: string | null;
  };
  assessmentSessions: RawAssessmentSession[];
  chatSessions: RawChatSession[];
  appointmentSummary: AppointmentRosterSummary;
  notifications: RawEmailNotification[];
}): string | null {
  const candidates = [
    params.profile.updated_at,
    params.profile.created_at,
    params.assessmentSessions[0]?.last_activity_at ?? null,
    params.chatSessions[0]?.last_message_at ?? null,
    params.appointmentSummary.latest_updated_at,
    params.notifications[0]?.created_at ?? null,
  ].filter(Boolean) as string[];

  if (candidates.length === 0) {
    return null;
  }

  return (
    candidates.sort((left, right) => Date.parse(right) - Date.parse(left))[0] ??
    null
  );
}

function buildCaseSummary(
  caseRow: RawAdminCase | undefined,
): AdminPatientCaseSummary {
  if (!caseRow) {
    return {
      id: null,
      status: "none",
      priority: null,
      updated_at: null,
    };
  }

  return {
    id: caseRow.id,
    status: caseRow.status,
    priority: caseRow.priority,
    updated_at: caseRow.updated_at,
  };
}

function buildPatientRosterCandidate(params: {
  profile: RawPatientProfile;
  fullName: string;
  email: string | null;
  controls: PatientAdminControlsRecord;
  latestChatSignal: LatestChatSignal | null;
}): AdminPatientRosterCandidate {
  const consultationProfile = getPatientConsultationProfileStatus({
    fullName: params.fullName,
    profile: {
      user_id: params.profile.user_id,
      consent_to_ai: params.profile.consent_to_ai,
      consent_to_data_processing: params.profile.consent_to_data_processing,
      date_of_birth: params.profile.date_of_birth,
      gender: params.profile.gender as PatientProfileRecord["gender"],
      gender_self_describe: params.profile.gender_self_describe,
      phone_number: params.profile.phone_number,
      photo_path: params.profile.photo_path,
      created_at: params.profile.created_at ?? undefined,
      updated_at: params.profile.updated_at ?? undefined,
    } satisfies PatientProfileRecord,
  });

  return {
    user_id: params.profile.user_id,
    full_name: params.fullName,
    email: params.email,
    photo_path: params.profile.photo_path,
    created_at: params.profile.created_at,
    consultation_profile_complete: consultationProfile.complete,
    missing_profile_fields:
      consultationProfile.missingFields.map(formatMissingField),
    consent_to_ai: params.profile.consent_to_ai,
    consent_to_data_processing: params.profile.consent_to_data_processing,
    latest_chat_severity: params.latestChatSignal?.risk_level ?? null,
    latest_chat_escalation: Boolean(
      params.latestChatSignal?.escalation_recommended,
    ),
    controls: toControlsSnapshot(params.controls),
  };
}

async function hydratePagedPatientListItems(
  candidates: AdminPatientRosterCandidate[],
): Promise<AdminPatientListItem[]> {
  const pagedPatientUserIds = candidates.map((candidate) => candidate.user_id);
  const [
    appointmentSummaryMap,
    assessmentSessionsMap,
    chatSessionsMap,
    notificationsMap,
  ] = await Promise.all([
    getAppointmentRosterSummaryMap(pagedPatientUserIds),
    getAssessmentSessionsMap(pagedPatientUserIds),
    getChatSessionsMap(pagedPatientUserIds),
    getPatientNotificationsMap(pagedPatientUserIds),
  ]);

  return Promise.all(
    candidates.map(async (candidate) => {
      const appointmentSummary = appointmentSummaryMap.get(
        candidate.user_id,
      ) ?? {
        latest_updated_at: null,
        upcoming_count: 0,
      };
      const photoUrl = await createPatientProfilePhotoSignedUrl(
        candidate.photo_path,
      );
      const { photo_path: _photoPath, ...item } = candidate;

      return {
        ...item,
        photo_url: photoUrl,
        last_activity_at: getRosterLastActivityAt({
          profile: candidate,
          assessmentSessions:
            assessmentSessionsMap.get(candidate.user_id) ?? [],
          chatSessions: chatSessionsMap.get(candidate.user_id) ?? [],
          appointmentSummary,
          notifications: notificationsMap.get(candidate.user_id) ?? [],
        }),
        active_chat_count: (chatSessionsMap.get(candidate.user_id) ?? [])
          .length,
        upcoming_appointment_count: appointmentSummary.upcoming_count,
        failed_notification_count: (
          notificationsMap.get(candidate.user_id) ?? []
        ).filter(
          (notification) =>
            notification.queue_status === "failed" ||
            notification.delivery_status === "bounced" ||
            notification.delivery_status === "complained" ||
            notification.delivery_status === "suppressed",
        ).length,
      };
    }),
  );
}

function matchesView(
  item: Pick<AdminPatientListItem, "controls" | "latest_chat_escalation">,
  status: AdminPatientView,
): boolean {
  switch (status) {
    case "active":
      return item.controls.access_status === "active";
    case "safety":
      return (
        item.controls.risk_status === "flagged" || item.latest_chat_escalation
      );
    case "manual_review":
      return item.controls.manual_review_required;
    case "suspended":
      return item.controls.access_status === "suspended";
    case "all":
    default:
      return true;
  }
}

function matchesSearch(
  item: Pick<AdminPatientListItem, "full_name" | "email">,
  search: string,
): boolean {
  const normalizedSearch = search.trim().toLowerCase();

  if (!normalizedSearch) {
    return true;
  }

  return [item.full_name, item.email ?? ""]
    .join(" ")
    .toLowerCase()
    .includes(normalizedSearch);
}

function buildSummary(
  items: Array<
    Pick<AdminPatientListItem, "controls" | "latest_chat_escalation">
  >,
): Record<AdminPatientView, number> {
  const summary: Record<AdminPatientView, number> = {
    all: items.length,
    active: 0,
    safety: 0,
    manual_review: 0,
    suspended: 0,
  };

  for (const item of items) {
    if (matchesView(item, "active")) {
      summary.active += 1;
    }

    if (matchesView(item, "safety")) {
      summary.safety += 1;
    }

    if (matchesView(item, "manual_review")) {
      summary.manual_review += 1;
    }

    if (matchesView(item, "suspended")) {
      summary.suspended += 1;
    }
  }

  return summary;
}

export async function listAdminPatientList(params: {
  status: AdminPatientView;
  search: string;
  page: number;
  limit: number;
}): Promise<{
  items: AdminPatientListItem[];
  summary: Record<AdminPatientView, number>;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  status: AdminPatientView;
  search: string;
}> {
  const page = Math.max(1, params.page);
  const limit = Math.max(1, Math.min(params.limit, PATIENT_ROSTER_LIMIT_MAX));
  const patientProfiles = await getPatientProfiles();
  const candidateUserIds = patientProfiles.map((profile) => profile.user_id);
  const adminEmails = parseAdminRosterEmailBlocklist(
    process.env.SHEHEALY_ADMIN_EMAILS,
  );
  const [userDirectory, doctorUserIds] = await Promise.all([
    getUserDirectoryEntries(candidateUserIds),
    getDoctorUserIds(candidateUserIds),
  ]);
  const rosterProfiles = patientProfiles.filter((profile) =>
    shouldIncludeAdminPatientRosterAccount({
      userId: profile.user_id,
      email: userDirectory.get(profile.user_id)?.email ?? null,
      doctorUserIds,
      adminEmails,
    }),
  );
  const patientUserIds = rosterProfiles.map((profile) => profile.user_id);
  const [adminControlsMap, latestChatSignalMap] = await Promise.all([
    getPatientAdminControlsMap(patientUserIds),
    getLatestChatSignalMap(patientUserIds),
  ]);

  const rosterCandidates = rosterProfiles.map((profile) =>
    buildPatientRosterCandidate({
      profile,
      fullName:
        userDirectory.get(profile.user_id)?.full_name?.trim() || "Patient",
      email: userDirectory.get(profile.user_id)?.email ?? null,
      controls:
        adminControlsMap.get(profile.user_id) ??
        buildDefaultPatientAdminControls(profile.user_id),
      latestChatSignal: latestChatSignalMap.get(profile.user_id) ?? null,
    }),
  );

  const summary = buildSummary(rosterCandidates);
  const filtered = rosterCandidates.filter(
    (item) =>
      matchesView(item, params.status) && matchesSearch(item, params.search),
  );
  const total = filtered.length;
  const pagedCandidates = filtered.slice((page - 1) * limit, page * limit);
  const pagedItems = await hydratePagedPatientListItems(pagedCandidates);

  return {
    items: pagedItems,
    summary,
    page,
    limit,
    total,
    has_more: page * limit < total,
    status: params.status,
    search: params.search.trim(),
  };
}

async function getPatientRiskSignals(params: {
  patientUserId: string;
  assessmentSessions: RawAssessmentSession[];
  chatSessions: RawChatSession[];
  latestChatMessagesMap: Map<string, RawChatMessage | null>;
  caseSummary: AdminPatientCaseSummary;
}): Promise<AdminPatientRiskSignal[]> {
  const signals: AdminPatientRiskSignal[] = [];
  const completedAssessments = params.assessmentSessions
    .filter((session) => session.completed_at)
    .slice(0, 2);
  const assessmentAnswersMap = await fetchAssessmentAnswersBatch(
    completedAssessments.map((session) => session.id),
  );

  for (const session of completedAssessments) {
    const answers = assessmentAnswersMap.get(session.id) ?? [];
    const summary = buildAssessmentSummary(answers, { audience: "doctor" });

    if (!summary) {
      continue;
    }

    signals.push({
      id: `assessment-${session.id}`,
      source: "assessment",
      title: "Latest assessment summary",
      summary,
      severity: "medium",
      timestamp: session.completed_at ?? session.started_at,
    });
  }

  for (const chatSession of params.chatSessions.slice(0, 3)) {
    const latestMessage = params.latestChatMessagesMap.get(chatSession.id);

    if (!latestMessage?.risk_level && !latestMessage?.escalation_recommended) {
      continue;
    }

    const severity =
      latestMessage.risk_level === "high"
        ? "high"
        : latestMessage.risk_level === "medium"
          ? "medium"
          : "low";

    signals.push({
      id: `chat-${chatSession.id}`,
      source: "chat",
      title: latestMessage.escalation_recommended
        ? "Eiva suggested escalation"
        : "Eiva risk signal",
      summary:
        chatSession.context_summary?.trim() ||
        latestMessage.content.trim() ||
        "Recent Eiva activity flagged for follow-up.",
      severity,
      timestamp: latestMessage.created_at,
    });
  }

  if (params.caseSummary.id && params.caseSummary.status !== "none") {
    signals.push({
      id: `case-${params.caseSummary.id}`,
      source: "case",
      title: "Open admin safety case",
      summary:
        params.caseSummary.status === "resolved"
          ? "This patient previously had a safety review that is now resolved."
          : "A patient safety review is currently open in the admin queue.",
      severity:
        params.caseSummary.priority === "urgent" ||
        params.caseSummary.priority === "high"
          ? "high"
          : "medium",
      timestamp: params.caseSummary.updated_at ?? new Date().toISOString(),
    });
  }

  return signals.sort(
    (left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp),
  );
}

export async function getAdminPatientDetail(
  patientUserId: string,
): Promise<AdminPatientDetail> {
  const [
    profile,
    userEntry,
    controls,
    notes,
    recentActions,
    assessmentSessionsMap,
    chatSessionsMap,
    appointmentsMap,
    riskCasesMap,
    notificationsMap,
  ] = await Promise.all([
    getPatientProfileByUserId(patientUserId),
    getUserDirectoryEntries([patientUserId]).then(
      (entries) => entries.get(patientUserId) ?? null,
    ),
    getEffectivePatientAdminControls(patientUserId),
    listAdminNotes({ entityType: "patient", entityId: patientUserId }),
    listAdminActions({ entityType: "patient", entityId: patientUserId }),
    getAssessmentSessionsMap([patientUserId]),
    getChatSessionsMap([patientUserId]),
    getAppointmentsMap([patientUserId]),
    getPatientRiskCasesMap([patientUserId]),
    getPatientNotificationsMap([patientUserId]),
  ]);

  if (!profile) {
    throw new Error("patient_user_id was not found.");
  }

  const [photoUrl, latestChatMessagesMap] = await Promise.all([
    createPatientProfilePhotoSignedUrl(profile.photo_path),
    getLatestChatMessagesMap(
      (chatSessionsMap.get(patientUserId) ?? []).map((session) => session.id),
    ),
  ]);

  const appointments = appointmentsMap.get(patientUserId) ?? [];
  const paymentsMap = await getLatestAppointmentPaymentSummaryMap({
    appointmentIds: appointments.map((appointment) => appointment.id),
    patientUserId,
  });
  const safetyCase = buildCaseSummary(riskCasesMap.get(patientUserId));
  const { age, genderLabel } = formatAdminPatientDemographics({
    dateOfBirth: profile.date_of_birth,
    gender: profile.gender,
    genderSelfDescribe: profile.gender_self_describe,
  });
  const consultationProfile = getPatientConsultationProfileStatus({
    fullName: userEntry?.full_name ?? "Patient",
    profile,
  });
  const latestChatMessage =
    latestChatMessagesMap.get(
      (chatSessionsMap.get(patientUserId) ?? [])[0]?.id ?? "",
    ) ?? null;

  const patient: AdminPatientRecord = {
    user_id: patientUserId,
    full_name: userEntry?.full_name?.trim() || "Patient",
    email: userEntry?.email ?? null,
    photo_url: photoUrl,
    created_at: profile.created_at ?? null,
    updated_at: profile.updated_at ?? null,
    last_activity_at: getLastActivityAt({
      profile,
      assessmentSessions: assessmentSessionsMap.get(patientUserId) ?? [],
      chatSessions: chatSessionsMap.get(patientUserId) ?? [],
      appointments,
      notifications: notificationsMap.get(patientUserId) ?? [],
    }),
    age,
    gender_label: genderLabel,
    phone_number: profile.phone_number ?? null,
    consent_to_ai: profile.consent_to_ai,
    consent_to_data_processing: profile.consent_to_data_processing,
    consultation_profile_complete: consultationProfile.complete,
    missing_profile_fields:
      consultationProfile.missingFields.map(formatMissingField),
    controls: toControlsSnapshot(controls),
    metrics: {
      completed_assessments: (
        assessmentSessionsMap.get(patientUserId) ?? []
      ).filter((session) => session.completed_at).length,
      active_chats: (chatSessionsMap.get(patientUserId) ?? []).length,
      total_appointments: appointments.length,
      upcoming_appointments: appointments.filter((appointment) =>
        ["payment_pending", "requested", "confirmed"].includes(
          appointment.status,
        ),
      ).length,
      failed_notifications: (notificationsMap.get(patientUserId) ?? []).filter(
        (notification) =>
          notification.queue_status === "failed" ||
          notification.delivery_status === "bounced" ||
          notification.delivery_status === "complained" ||
          notification.delivery_status === "suppressed",
      ).length,
    },
    latest_chat_severity: latestChatMessage?.risk_level ?? null,
    latest_chat_escalation: Boolean(latestChatMessage?.escalation_recommended),
  };

  const consultations: AdminPatientConsultationItem[] = appointments.map(
    (appointment) => {
      const payment = paymentsMap.get(appointment.id);

      return {
        id: appointment.id,
        doctor_name: appointment.doctor_name,
        starts_at: appointment.starts_at,
        status: appointment.status,
        patient_cancellation_requested_at:
          appointment.patient_cancellation_requested_at,
        consultation_mode: appointment.consultation_mode,
        payment_status: payment?.status ?? null,
        payment_source_label: payment?.payment_source_label ?? null,
        booking_notes: appointment.booking_notes,
      };
    },
  );

  const notifications: AdminPatientNotificationItem[] = (
    notificationsMap.get(patientUserId) ?? []
  )
    .slice(0, 10)
    .map((notification) => ({
      id: notification.id,
      template_key: notification.template_key,
      subject: notification.subject,
      queue_status: notification.queue_status,
      delivery_status: notification.delivery_status,
      last_error: notification.last_error,
      created_at: notification.created_at,
      sent_at: notification.sent_at,
      to_email: notification.to_email,
    }));

  const risk_signals = await getPatientRiskSignals({
    patientUserId,
    assessmentSessions: assessmentSessionsMap.get(patientUserId) ?? [],
    chatSessions: chatSessionsMap.get(patientUserId) ?? [],
    latestChatMessagesMap,
    caseSummary: safetyCase,
  });

  return {
    patient,
    consultations,
    notifications,
    risk_signals,
    safety_case: safetyCase,
    notes,
    recent_actions: recentActions.slice(0, 20),
  };
}

async function upsertPatientRiskCase(params: {
  adminUserId: string;
  patientUserId: string;
  status: "open" | "in_progress" | "resolved";
  priority: "medium" | "high" | "urgent";
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from("admin_cases").upsert(
        {
          case_type: "patient_risk",
          subject_type: "patient",
          subject_id: params.patientUserId,
          entity_type: "patient",
          entity_id: params.patientUserId,
          queue_type: "patient_risk",
          status: params.status,
          priority: params.priority,
          assigned_admin_user_id: params.adminUserId,
          escalated_at:
            params.status === "open" && params.priority === "urgent"
              ? new Date().toISOString()
              : null,
          resolved_at:
            params.status === "resolved" ? new Date().toISOString() : null,
        },
        {
          onConflict: "queue_type,entity_type,entity_id",
        },
      ))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to update the patient safety case.",
    );
  }
}

async function patchPatientAdminControls(params: {
  patientUserId: string;
  patch: Record<string, unknown>;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from("patient_admin_controls").upsert(
        {
          patient_user_id: params.patientUserId,
          ...params.patch,
        },
        {
          onConflict: "patient_user_id",
        },
      ))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to update patient admin controls.",
    );
  }
}

export async function mutateAdminPatient(params: {
  adminUserId: string;
  patientUserId: string;
  action: AdminPatientMutationAction;
  reason?: string | null;
  outreachStatus?: PatientAdminControlsRecord["outreach_status"];
  appointmentId?: string | null;
  notificationId?: string | null;
}): Promise<void> {
  const normalizedReason = params.reason?.trim() ?? null;
  const now = new Date().toISOString();

  switch (params.action) {
    case "suspend_access": {
      if (!normalizedReason) {
        throw new Error("A reason is required to suspend access.");
      }

      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          access_status: "suspended",
          access_reason: normalizedReason,
          access_updated_at: now,
          access_updated_by: params.adminUserId,
        },
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: "patient_access_suspended",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
      });
      break;
    }
    case "restore_access": {
      if (!normalizedReason) {
        throw new Error("A reason is required to restore access.");
      }

      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          access_status: "active",
          access_reason: normalizedReason,
          access_updated_at: now,
          access_updated_by: params.adminUserId,
        },
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: "patient_access_restored",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
      });
      break;
    }
    case "pause_bookings":
    case "resume_bookings": {
      if (!normalizedReason) {
        throw new Error("A reason is required for booking controls.");
      }

      const isPause = params.action === "pause_bookings";
      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          bookings_status: isPause ? "paused" : "active",
          bookings_reason: normalizedReason,
          bookings_updated_at: now,
          bookings_updated_by: params.adminUserId,
        },
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: isPause
          ? "patient_bookings_paused"
          : "patient_bookings_resumed",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
      });
      break;
    }
    case "pause_chat":
    case "resume_chat": {
      if (!normalizedReason) {
        throw new Error("A reason is required for Eiva chat controls.");
      }

      const isPause = params.action === "pause_chat";
      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          chat_status: isPause ? "paused" : "active",
          chat_reason: normalizedReason,
          chat_updated_at: now,
          chat_updated_by: params.adminUserId,
        },
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: isPause ? "patient_chat_paused" : "patient_chat_resumed",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
      });
      break;
    }
    case "require_manual_review":
    case "clear_manual_review": {
      if (!normalizedReason) {
        throw new Error("A reason is required for manual review changes.");
      }

      const requiresReview = params.action === "require_manual_review";
      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          manual_review_required: requiresReview,
          manual_review_reason: normalizedReason,
          manual_review_updated_at: now,
          manual_review_updated_by: params.adminUserId,
        },
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: requiresReview
          ? "patient_manual_review_required"
          : "patient_manual_review_cleared",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
      });
      break;
    }
    case "flag_risk": {
      if (!normalizedReason) {
        throw new Error(
          "A reason is required to flag a patient for urgent review.",
        );
      }

      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          risk_status: "flagged",
          risk_reason: normalizedReason,
          risk_updated_at: now,
          risk_updated_by: params.adminUserId,
        },
      });
      await upsertPatientRiskCase({
        adminUserId: params.adminUserId,
        patientUserId: params.patientUserId,
        status: "open",
        priority: "urgent",
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: "patient_risk_flagged",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
      });

      try {
        await queueUrgentPatientCaseOpenedNotification({
          patientUserId: params.patientUserId,
          summary: normalizedReason,
          caseUpdatedAt: now,
        });
      } catch (error) {
        console.error("Failed to queue urgent patient case notification.", {
          patientUserId: params.patientUserId,
          error:
            error instanceof Error
              ? error.message
              : "Unknown notification error.",
        });
      }
      break;
    }
    case "resolve_risk": {
      if (!normalizedReason) {
        throw new Error(
          "A reason is required to resolve a patient risk review.",
        );
      }

      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          risk_status: "normal",
          risk_reason: normalizedReason,
          risk_updated_at: now,
          risk_updated_by: params.adminUserId,
        },
      });
      await upsertPatientRiskCase({
        adminUserId: params.adminUserId,
        patientUserId: params.patientUserId,
        status: "resolved",
        priority: "high",
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: "patient_risk_resolved",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
      });
      break;
    }
    case "flag_duplicate":
    case "clear_duplicate": {
      if (!normalizedReason) {
        throw new Error("A reason is required for duplicate-account review.");
      }

      const isFlagged = params.action === "flag_duplicate";
      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          duplicate_status: isFlagged ? "flagged" : "clear",
          duplicate_reason: normalizedReason,
          duplicate_updated_at: now,
          duplicate_updated_by: params.adminUserId,
        },
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: isFlagged
          ? "patient_duplicate_flagged"
          : "patient_duplicate_cleared",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
      });
      break;
    }
    case "update_outreach_status": {
      if (!params.outreachStatus) {
        throw new Error("outreach_status is required.");
      }

      await patchPatientAdminControls({
        patientUserId: params.patientUserId,
        patch: {
          outreach_status: params.outreachStatus,
          outreach_note: normalizedReason,
          outreach_updated_at: now,
          outreach_updated_by: params.adminUserId,
        },
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: `patient_outreach_${params.outreachStatus}`,
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
        metadata: {
          outreach_status: params.outreachStatus,
        },
      });
      break;
    }
    case "cancel_appointment": {
      if (!params.appointmentId?.trim()) {
        throw new Error("appointment_id is required.");
      }

      if (!normalizedReason) {
        throw new Error("A reason is required to cancel a consultation.");
      }

      await cancelAppointment({
        userId: params.patientUserId,
        appointmentId: params.appointmentId.trim(),
        cancelledByRole: "admin",
      });
      await approvePendingAppointmentCancellationRequestForAppointment({
        appointmentId: params.appointmentId.trim(),
        adminUserId: params.adminUserId,
        reason: normalizedReason,
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: "patient_appointment_cancelled_by_admin",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
        metadata: {
          appointment_id: params.appointmentId.trim(),
        },
      });
      break;
    }
    case "retry_notification": {
      if (!params.notificationId?.trim()) {
        throw new Error("notification_id is required.");
      }

      await replayEmailNotificationForAdmin({
        adminUserId: params.adminUserId,
        notificationId: params.notificationId.trim(),
      });
      await logAdminAction({
        adminUserId: params.adminUserId,
        actionType: "patient_notification_retried",
        entityType: "patient",
        entityId: params.patientUserId,
        targetUserId: params.patientUserId,
        reason: normalizedReason,
        metadata: {
          notification_id: params.notificationId.trim(),
        },
      });
      break;
    }
    default:
      throw new Error("Unsupported patient admin action.");
  }

  invalidateAdminWorkspaceCache();
}
