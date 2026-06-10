import {
  formatAdminDoctorMissingFieldLabel,
  type AdminDoctorDetail,
  type AdminDoctorRecord,
} from "./adminDoctors.ts";

type RecurringAvailability = AdminDoctorDetail["recurring_availability"];

type DoctorReadinessAuditInput = Pick<
  AdminDoctorRecord,
  | "consultation_modes"
  | "fee_amount"
  | "is_accepting_patients"
  | "readiness"
  | "specialization_names"
  | "terminated"
  | "verification_status"
>;

export type DoctorAvailabilityDay = {
  weekday: number;
  label: string;
  isActive: boolean;
  slots: string[];
};

export type DoctorReadinessAuditCheck = {
  label: string;
  passed: boolean;
  detail: string;
};

export type DoctorReadinessAudit = {
  checks: DoctorReadinessAuditCheck[];
  completionPercent: number;
  missingCount: number;
  missingFieldLabels: string[];
  statusLabel: string;
  summary: string;
};

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatPlainTimeValue(value: string): string {
  const date = new Date(`2026-01-01T${value}`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function buildDoctorAvailabilityBoard(
  recurringAvailability: RecurringAvailability,
): DoctorAvailabilityDay[] {
  const selectedWeekdays = new Set(recurringAvailability?.weekdays ?? []);
  const slotLabel = recurringAvailability
    ? `${formatPlainTimeValue(recurringAvailability.start_time)} - ${formatPlainTimeValue(recurringAvailability.end_time)}`
    : null;

  return WEEKDAY_LABELS.map((label, weekday) => ({
    weekday,
    label,
    isActive: selectedWeekdays.has(weekday),
    slots: selectedWeekdays.has(weekday) && slotLabel ? [slotLabel] : [],
  }));
}

export function buildDoctorReadinessAudit(
  doctor: DoctorReadinessAuditInput,
): DoctorReadinessAudit {
  const checks: DoctorReadinessAuditCheck[] = [
    {
      label: "Directory readiness",
      passed: doctor.readiness.ready_for_directory,
      detail: doctor.readiness.ready_for_directory
        ? "Required profile fields are complete for discovery."
        : "Missing required profile fields still block directory approval.",
    },
    {
      label: "Verification review",
      passed: doctor.verification_status === "verified",
      detail:
        doctor.verification_status === "verified"
          ? "The healer has already been approved by admin."
          : "The healer is still waiting on final admin approval.",
    },
    {
      label: "Consultation fee listed",
      passed: doctor.fee_amount !== null,
      detail:
        doctor.fee_amount !== null
          ? "Patients can see a consultation charge before booking."
          : "Add a fee before publishing this profile broadly.",
    },
    {
      label: "Specialties added",
      passed: doctor.specialization_names.length > 0,
      detail:
        doctor.specialization_names.length > 0
          ? "The profile includes at least one specialty."
          : "Add a specialty so patients can discover the healer by expertise.",
    },
    {
      label: "Consult modes enabled",
      passed: doctor.consultation_modes.length > 0,
      detail:
        doctor.consultation_modes.length > 0
          ? "Booking modes are configured for patients."
          : "Enable at least one consult mode for booking availability.",
    },
    {
      label: "Directory intake open",
      passed: doctor.is_accepting_patients && !doctor.terminated,
      detail:
        doctor.is_accepting_patients && !doctor.terminated
          ? "New patients can discover and book this healer."
          : "Patient intake is currently hidden or access is disabled.",
    },
  ];

  const passedChecks = checks.filter((check) => check.passed).length;
  const completionPercent = Math.round((passedChecks / checks.length) * 100);
  const missingFieldLabels = doctor.readiness.missing_fields.map(
    formatAdminDoctorMissingFieldLabel,
  );
  const missingCount = missingFieldLabels.length;

  return {
    checks,
    completionPercent,
    missingCount,
    missingFieldLabels,
    statusLabel: doctor.readiness.ready_for_directory
      ? "Profile ready"
      : "Needs attention",
    summary: doctor.readiness.ready_for_directory
      ? "Profile details are complete enough for public discovery and booking."
      : `${missingCount} required item${missingCount === 1 ? "" : "s"} still need attention before approval.`,
  };
}
