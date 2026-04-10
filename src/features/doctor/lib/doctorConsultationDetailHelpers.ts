import type {
  DoctorAppointmentOutcome,
  DoctorCareStatus,
  DoctorConsultationDetail,
} from "@/src/features/doctor/lib/doctorPortal";
import { parsePrescriptionMedicationRows } from "@/src/features/doctor/lib/prescriptions";

export type MedicationRow = {
  id: string;
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
};

export type FollowUpPresetId =
  | ""
  | "7_days"
  | "1_month"
  | "3_months"
  | "6_months"
  | "1_year";

export function createMedicationRow(
  overrides?: Partial<MedicationRow>,
): MedicationRow {
  return {
    id: `medication-${Math.random().toString(36).slice(2, 9)}`,
    medicine: "",
    dosage: "",
    frequency: "",
    duration: "",
    ...overrides,
  };
}

function addMonths(baseDate: Date, count: number): Date {
  const next = new Date(baseDate);
  next.setMonth(next.getMonth() + count);
  return next;
}

export function buildFollowUpPresetDateIso(
  preset: FollowUpPresetId,
  anchorDateString: string | null | undefined,
): string | null {
  if (!preset) {
    return null;
  }

  const anchor = anchorDateString ? new Date(anchorDateString) : new Date();
  const baseDate = Number.isNaN(anchor.getTime()) ? new Date() : anchor;
  const next = new Date(baseDate);

  switch (preset) {
    case "7_days":
      next.setDate(next.getDate() + 7);
      break;
    case "1_month":
      return addMonths(baseDate, 1).toISOString();
    case "3_months":
      return addMonths(baseDate, 3).toISOString();
    case "6_months":
      return addMonths(baseDate, 6).toISOString();
    case "1_year":
      next.setFullYear(next.getFullYear() + 1);
      break;
    default:
      return null;
  }

  return next.toISOString();
}

export function parseMedicationRows(value: string | null): MedicationRow[] {
  const parsed = parsePrescriptionMedicationRows(value);

  if (parsed.length === 0) {
    return [createMedicationRow()];
  }

  return parsed.map((row) =>
    createMedicationRow({
      medicine: row.medicine,
      dosage: row.dosage,
      frequency: row.frequency,
      duration: row.duration,
    }),
  );
}

export function formatMedicationRows(rows: MedicationRow[]): string {
  return rows
    .map((row) =>
      [row.medicine, row.dosage, row.frequency, row.duration]
        .map((value) => value.trim())
        .filter(Boolean)
        .join(" | "),
    )
    .filter(Boolean)
    .join("\n");
}

export function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDateOnly(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatTimeOnly(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatAppointmentTimeRange(
  detail: DoctorConsultationDetail,
): string {
  const startLabel = formatTimeOnly(detail.appointment.starts_at);

  if (!detail.appointment.ends_at) {
    return startLabel;
  }

  const durationSuffix =
    detail.appointment.duration_minutes &&
    detail.appointment.duration_minutes > 0
      ? ` (${detail.appointment.duration_minutes} min)`
      : "";

  return `${startLabel} - ${formatTimeOnly(detail.appointment.ends_at)}${durationSuffix}`;
}

export function formatConsultationModeLabel(
  mode: DoctorConsultationDetail["appointment"]["mode"],
): string {
  switch (mode) {
    case "voice":
      return "Voice consultation";
    case "video":
      return "Video consultation";
    case "chat":
      return "Chat consultation";
    case "in_person":
      return "In-person consultation";
    default:
      return mode;
  }
}

export function isInProgressAppointment(
  detail: DoctorConsultationDetail,
): boolean {
  if (detail.appointment.status !== "confirmed") {
    return false;
  }

  const now = Date.now();
  const startsAt = new Date(detail.appointment.starts_at).getTime();
  const endsAt = detail.appointment.ends_at
    ? new Date(detail.appointment.ends_at).getTime()
    : Number.NaN;

  if (Number.isNaN(startsAt)) {
    return false;
  }

  if (!Number.isNaN(endsAt)) {
    return startsAt <= now && endsAt >= now;
  }

  return Math.abs(startsAt - now) <= 30 * 60 * 1000;
}

export function formatAppointmentStatusLabel(
  detail: DoctorConsultationDetail,
): string {
  if (isInProgressAppointment(detail)) {
    return "In progress";
  }

  switch (detail.appointment.status) {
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
    default:
      return detail.appointment.status.replace(/_/g, " ");
  }
}

export function getPatientInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) {
    return "SH";
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

export function getVisitReason(detail: DoctorConsultationDetail): string {
  return (
    detail.note?.presenting_concern?.trim() ||
    detail.latest_assessment_summary?.trim() ||
    detail.appointment.booking_notes?.trim() ||
    "No visit reason has been recorded for this appointment yet."
  );
}

export function getAppointmentNotes(detail: DoctorConsultationDetail): string {
  return (
    detail.note?.note_text?.trim() ||
    detail.note?.clinical_observations?.trim() ||
    detail.appointment.booking_notes?.trim() ||
    "No additional appointment notes have been added yet."
  );
}

export function formatCareStatusLabel(
  status: DoctorCareStatus | null,
): string {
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
      return "Not set";
  }
}

export function formatOutcomeLabel(
  outcome: DoctorAppointmentOutcome | null,
): string {
  switch (outcome) {
    case "routine_follow_up":
      return "Routine follow-up";
    case "requires_follow_up":
      return "Requires follow-up";
    case "referred_out":
      return "Referred out";
    case "self_help_plan_given":
      return "Self-help plan given";
    case "urgent_review_needed":
      return "Urgent review needed";
    default:
      return "Not set";
  }
}

export function formatPatientDemographics(
  detail: DoctorConsultationDetail,
): string {
  const parts = [
    detail.appointment.patient_age !== null
      ? `${detail.appointment.patient_age} years`
      : "Age unavailable",
    detail.appointment.patient_gender ?? "Gender unavailable",
  ];

  return parts.join(" • ");
}
