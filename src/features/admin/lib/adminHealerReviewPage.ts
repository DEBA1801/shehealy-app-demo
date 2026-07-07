import {
  formatAdminHealerMissingFieldLabel,
  type AdminHealerDetail,
  type AdminHealerRecord,
} from "./adminHealers.ts";

type RecurringAvailability = AdminHealerDetail["recurring_availability"];

type HealerReadinessAuditInput = Pick<
  AdminHealerRecord,
  | "consultation_modes"
  | "fee_amount"
  | "is_accepting_healies"
  | "readiness"
  | "specialization"
  | "specialization_names"
  | "terminated"
  | "verification_status"
>;

export type HealerAvailabilityDay = {
  weekday: number;
  label: string;
  isActive: boolean;
  slots: string[];
};

export type HealerReadinessAuditCheck = {
  label: string;
  passed: boolean;
  detail: string;
};

export type HealerReadinessAudit = {
  checks: HealerReadinessAuditCheck[];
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

export function buildHealerAvailabilityBoard(
  recurringAvailability: RecurringAvailability,
): HealerAvailabilityDay[] {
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

export function buildHealerReadinessAudit(
  healer: HealerReadinessAuditInput,
): HealerReadinessAudit {
  const hasListedFee = healer.fee_amount !== null && healer.fee_amount > 0;
  const checks: HealerReadinessAuditCheck[] = [
    {
      label: "Directory readiness",
      passed: healer.readiness.ready_for_directory,
      detail: healer.readiness.ready_for_directory
        ? "Required profile fields are complete for discovery."
        : "Missing required profile fields still block directory approval.",
    },
    {
      label: "Verification review",
      passed: healer.verification_status === "verified",
      detail:
        healer.verification_status === "verified"
          ? "The healer has already been approved by admin."
          : "The healer is still waiting on final admin approval.",
    },
    {
      label: "Consultation fee listed",
      passed: hasListedFee,
      detail:
        hasListedFee
          ? "Healies can see a consultation charge before booking."
          : "Add a fee before publishing this profile broadly.",
    },
    {
      label: "Specialization",
      passed: Boolean(healer.specialization),
      detail: healer.specialization
        ? "The healer has selected a public role specialization."
        : "Select whether this healer is a psychiatrist, psychologist, or emotional support listener.",
    },
    {
      label: "Expertise added",
      passed: healer.specialization_names.length > 0,
      detail:
        healer.specialization_names.length > 0
          ? "The profile includes at least one expertise tag."
          : "Add expertise so healies can discover the healer by focus area.",
    },
    {
      label: "Consult modes enabled",
      passed: healer.consultation_modes.length > 0,
      detail:
        healer.consultation_modes.length > 0
          ? "Booking modes are configured for healies."
          : "Enable at least one consult mode for booking availability.",
    },
    {
      label: "Directory intake open",
      passed: healer.is_accepting_healies && !healer.terminated,
      detail:
        healer.is_accepting_healies && !healer.terminated
          ? "New healies can discover and book this healer."
          : "Healie intake is currently hidden or access is disabled.",
    },
    {
      label: "Availability setup",
      passed: !healer.readiness.missing_fields.includes("Availability"),
      detail: !healer.readiness.missing_fields.includes("Availability")
        ? "Weekly availability rules have been configured."
        : "Availability hours must be set up before approval.",
    },
  ];

  const passedChecks = checks.filter((check) => check.passed).length;
  const completionPercent = Math.round((passedChecks / checks.length) * 100);
  const missingFieldLabels = healer.readiness.missing_fields.map((field) => {
    const label = formatAdminHealerMissingFieldLabel(field);
    if (field === "Photo" || field === "photo" || label === "Photo") {
      return "Photo (optional)";
    }
    if (field === "Bio" || field === "bio" || label === "Bio") {
      return "Bio (optional)";
    }
    return label;
  });
  const missingCount = missingFieldLabels.length;

  return {
    checks,
    completionPercent,
    missingCount,
    missingFieldLabels,
    statusLabel: healer.readiness.ready_for_directory
      ? "Profile ready"
      : "Needs attention",
    summary: healer.readiness.ready_for_directory
      ? "Profile details are complete enough for public discovery and booking."
      : `${missingCount} required item${missingCount === 1 ? "" : "s"} still need attention before approval.`,
  };
}
