import type { AssessmentSignalSnapshot } from "@/src/shared/lib/assessmentSummary";
import type { DoctorConsultationMode } from "@/src/shared/lib/doctors";

type DoctorCareStatusLike =
  | "new_patient"
  | "ongoing_care"
  | "high_attention"
  | "awaiting_response"
  | "completed_care";

type DoctorFollowUpTaskTypeLike =
  | "check_in"
  | "medication_review"
  | "reassess_sleep"
  | "follow_up_visit"
  | "care_plan_review"
  | "custom";

type PatientAssessmentContextLike = {
  latest_summary: string | null;
  latest_signals: AssessmentSignalSnapshot | null;
  previous_signals: AssessmentSignalSnapshot | null;
};

type PatientChatContextLike = {
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  last_chat_activity_at: string | null;
};

type FollowUpTaskLike = {
  task_type: DoctorFollowUpTaskTypeLike;
  title: string;
  notes: string | null;
  due_at: string;
  status: string;
};

export function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

export function pickLatestTimestamp(
  values: Array<string | null | undefined>,
): string | null {
  let latestValue: string | null = null;
  let latestTimestamp = 0;

  for (const value of values) {
    const timestamp = getTimestampMs(value);

    if (timestamp > latestTimestamp) {
      latestTimestamp = timestamp;
      latestValue = value ?? null;
    }
  }

  return latestValue;
}

export function truncateText(
  value: string | null,
  maxLength: number,
): string | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return `${trimmed.slice(0, maxLength - 1).trimEnd()}...`;
}

export function formatCareStatusLabel(status: DoctorCareStatusLike): string {
  switch (status) {
    case "new_patient":
      return "New patient";
    case "ongoing_care":
      return "Ongoing care";
    case "high_attention":
      return "High attention";
    case "awaiting_response":
      return "Awaiting response";
    case "completed_care":
      return "Completed care";
    default:
      return "Patient status";
  }
}

export function formatTaskTypeLabel(
  taskType: DoctorFollowUpTaskTypeLike,
): string {
  switch (taskType) {
    case "check_in":
      return "Check-in";
    case "medication_review":
      return "Medication review";
    case "reassess_sleep":
      return "Reassess sleep";
    case "follow_up_visit":
      return "Follow-up visit";
    case "care_plan_review":
      return "Care plan review";
    case "custom":
      return "Follow-up task";
    default:
      return "Follow-up task";
  }
}

export function formatModeLabel(mode: DoctorConsultationMode): string {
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

export function formatAppointmentStatusLabel(status: string): string {
  switch (status) {
    case "payment_pending":
      return "Payment pending";
    case "requested":
      return "Pending";
    case "confirmed":
      return "Confirmed";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    case "no_show":
      return "Unattended";
    case "payment_failed":
      return "Payment failed";
    case "payment_expired":
      return "Payment expired";
    default:
      return status.replace(/_/g, " ");
  }
}

export function isHighSeverityChat(value: string | null | undefined): boolean {
  return value === "high";
}

function buildAssessmentSnapshotPoints(
  signals: AssessmentSignalSnapshot | null,
): string[] {
  if (!signals) {
    return [];
  }

  const points: string[] = [];

  if (signals.sleep_state) {
    points.push(`Sleep: ${signals.sleep_state}`);
  }

  if (typeof signals.energy_level === "number") {
    points.push(`Energy strain: ${signals.energy_level}/5`);
  }

  if (typeof signals.focus_level === "number") {
    points.push(`Focus strain: ${signals.focus_level}/5`);
  }

  if (signals.support_state) {
    points.push(`Support: ${signals.support_state}`);
  }

  if (typeof signals.safety_level === "number") {
    points.push(`Emotional safety: ${signals.safety_level}/5`);
  }

  return points.slice(0, 4);
}

function buildAssessmentRiskFlags(params: {
  signals: AssessmentSignalSnapshot | null;
  latestChatEscalation: boolean;
  latestChatSeverity: string | null;
  careStatus: DoctorCareStatusLike;
  dueFollowUpCount: number;
}): string[] {
  const flags: string[] = [];

  if (params.latestChatEscalation) {
    flags.push("Recent Eiva chat recommended escalation.");
  }

  if (params.latestChatSeverity && params.latestChatSeverity !== "low") {
    flags.push(`Latest Eiva chat risk signal: ${params.latestChatSeverity}.`);
  }

  if (
    params.signals?.safety_level !== null &&
    params.signals?.safety_level !== undefined &&
    params.signals.safety_level <= 2
  ) {
    flags.push(
      "Patient reported low emotional safety in the latest assessment.",
    );
  }

  if (
    params.signals?.support_state === "Not really" ||
    params.signals?.support_state === "I do not really feel supported" ||
    params.signals?.support_state === "I do not feel emotionally safe right now"
  ) {
    flags.push("Patient reported limited available support.");
  }

  if (
    (params.signals?.energy_level ?? 0) >= 4 &&
    (params.signals?.focus_level ?? 0) >= 4
  ) {
    flags.push("High day-to-day strain across energy and focus.");
  }

  if (params.careStatus === "high_attention") {
    flags.push("This patient is currently marked as high attention.");
  }

  if (params.dueFollowUpCount > 0) {
    flags.push("There are overdue follow-up tasks for this patient.");
  }

  return flags;
}

function getAssessmentStrainScore(
  signals: AssessmentSignalSnapshot | null,
): number | null {
  if (!signals) {
    return null;
  }

  const energy = signals.energy_level ?? 3;
  const focus = signals.focus_level ?? 3;
  const safety = signals.safety_level ?? 3;

  return energy + focus + (6 - safety);
}

function buildSinceLastVisitSummary(params: {
  latestSignals: AssessmentSignalSnapshot | null;
  previousSignals: AssessmentSignalSnapshot | null;
}): string | null {
  if (!params.latestSignals || !params.previousSignals) {
    return null;
  }

  const latestScore = getAssessmentStrainScore(params.latestSignals);
  const previousScore = getAssessmentStrainScore(params.previousSignals);

  if (latestScore === null || previousScore === null) {
    return null;
  }

  const delta = latestScore - previousScore;

  if (delta >= 2) {
    return "Since the previous assessment, overall strain appears to be worsening.";
  }

  if (delta <= -2) {
    return "Since the previous assessment, overall strain appears to be easing.";
  }

  if (
    params.latestSignals.support_state !==
      params.previousSignals.support_state &&
    params.latestSignals.support_state
  ) {
    return `Since the previous assessment, the patient's support picture has shifted to: ${params.latestSignals.support_state}.`;
  }

  return "Since the previous assessment, symptom burden looks broadly stable.";
}

export function buildDoctorBrief(params: {
  assessment: PatientAssessmentContextLike | undefined;
  chat: PatientChatContextLike | undefined;
  careStatus: { care_status: DoctorCareStatusLike } | undefined;
  followUpTasks: FollowUpTaskLike[];
}): {
  summary: string | null;
  risk_flags: string[];
  snapshot_points: string[];
  since_last_visit: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  last_chat_activity_at: string | null;
} {
  const assessment = params.assessment;
  const chat = params.chat;
  const careStatus = params.careStatus?.care_status ?? "new_patient";
  const dueFollowUpCount = params.followUpTasks.filter(
    (task) =>
      task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
  ).length;

  return {
    summary: assessment?.latest_summary ?? null,
    risk_flags: buildAssessmentRiskFlags({
      signals: assessment?.latest_signals ?? null,
      latestChatEscalation: chat?.latest_chat_escalation ?? false,
      latestChatSeverity: chat?.latest_chat_severity ?? null,
      careStatus,
      dueFollowUpCount,
    }),
    snapshot_points: buildAssessmentSnapshotPoints(
      assessment?.latest_signals ?? null,
    ),
    since_last_visit: buildSinceLastVisitSummary({
      latestSignals: assessment?.latest_signals ?? null,
      previousSignals: assessment?.previous_signals ?? null,
    }),
    latest_chat_severity: chat?.latest_chat_severity ?? null,
    latest_chat_escalation: chat?.latest_chat_escalation ?? false,
    last_chat_activity_at: chat?.last_chat_activity_at ?? null,
  };
}
