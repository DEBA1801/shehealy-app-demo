import type { DoctorConsultationMode } from "@/src/shared/lib/doctors";

import {
  formatModeLabel,
  getTimestampMs,
  isHighSeverityChat,
  pickLatestTimestamp,
} from "@/src/features/doctor/lib/doctorPortalHelpers";

type NotificationAppointmentLike = {
  id: string;
  starts_at: string;
  updated_at: string;
  created_at: string;
  mode: DoctorConsultationMode;
  status: string;
};

type NotificationTaskLike = {
  id: string;
  appointment_id: string | null;
  title: string;
  due_at: string;
  updated_at: string;
  status: string;
};

type NotificationNoteLike = {
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  follow_up_at: string | null;
  appointment_outcome: string | null;
};

type NotificationCareStatusLike = {
  latest_appointment_id: string | null;
  care_status:
    | "new_patient"
    | "ongoing_care"
    | "high_attention"
    | "awaiting_response"
    | "completed_care";
  last_reviewed_at: string | null;
};

type NotificationChatLike = {
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  last_chat_activity_at: string | null;
};

function formatDoctorNotificationDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "the scheduled consultation";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function hasStructuredConsultationNoteContent(
  note: NotificationNoteLike | null | undefined,
): boolean {
  return Boolean(
    note &&
    (note.note_text?.trim() ||
      note.prescription_text?.trim() ||
      note.follow_up_plan?.trim() ||
      note.presenting_concern?.trim() ||
      note.clinical_observations?.trim() ||
      note.care_plan?.trim() ||
      note.follow_up_at ||
      note.appointment_outcome),
  );
}

export function buildDoctorConsultationNotification(params: {
  appointment: NotificationAppointmentLike;
  patientName: string;
}): {
  id: string;
  kind: "consultation_request" | "consultation_status";
  title: string;
  message: string;
  timestamp: string;
  href: string;
  tone: "default" | "attention";
} | null {
  const consultationLabel = `${formatModeLabel(params.appointment.mode)} consultation on ${formatDoctorNotificationDateTime(params.appointment.starts_at)}`;

  switch (params.appointment.status) {
    case "requested":
      return {
        id: `doctor-consultation-request-${params.appointment.id}-${params.appointment.updated_at}`,
        kind: "consultation_request",
        title: "New consultation request",
        message: `${params.patientName} requested a ${consultationLabel.toLowerCase()}.`,
        timestamp:
          params.appointment.updated_at || params.appointment.created_at,
        href: `/doctor/consultations/${params.appointment.id}`,
        tone: "attention",
      };
    case "confirmed":
      return {
        id: `doctor-consultation-status-${params.appointment.id}-${params.appointment.updated_at}`,
        kind: "consultation_status",
        title: "New appointment scheduled",
        message: `${params.patientName}'s ${consultationLabel.toLowerCase()} is confirmed.`,
        timestamp: params.appointment.updated_at,
        href: `/doctor/consultations/${params.appointment.id}`,
        tone: "attention",
      };
    case "cancelled":
      return {
        id: `doctor-consultation-status-${params.appointment.id}-${params.appointment.updated_at}`,
        kind: "consultation_status",
        title: "Consultation cancelled",
        message: `${params.patientName}'s ${consultationLabel.toLowerCase()} was cancelled.`,
        timestamp: params.appointment.updated_at,
        href: `/doctor/consultations/${params.appointment.id}`,
        tone: "default",
      };
    case "no_show":
      return {
        id: `doctor-consultation-status-${params.appointment.id}-${params.appointment.updated_at}`,
        kind: "consultation_status",
        title: "Patient missed consultation",
        message: `${params.patientName} was marked as missed for the ${consultationLabel.toLowerCase()}.`,
        timestamp: params.appointment.updated_at,
        href: `/doctor/consultations/${params.appointment.id}`,
        tone: "attention",
      };
    default:
      return null;
  }
}

export function buildDoctorFollowUpNotification(params: {
  patientName: string;
  task: NotificationTaskLike;
}): {
  id: string;
  kind: "follow_up_due";
  title: string;
  message: string;
  timestamp: string;
  href: string;
  tone: "attention";
} | null {
  if (
    params.task.status !== "open" ||
    getTimestampMs(params.task.due_at) > Date.now()
  ) {
    return null;
  }

  return {
    id: `doctor-follow-up-${params.task.id}-${params.task.updated_at}`,
    kind: "follow_up_due",
    title: `Follow-up due for ${params.patientName}`,
    message: `${params.task.title} is overdue. Review the patient plan and decide the next outreach step.`,
    timestamp: params.task.due_at,
    href: params.task.appointment_id
      ? `/doctor/consultations/${params.task.appointment_id}`
      : "/doctor/patients",
    tone: "attention",
  };
}

export function buildDoctorDocumentationPendingNotification(params: {
  appointment: NotificationAppointmentLike;
  patientName: string;
  note: NotificationNoteLike | null;
  careStatus: NotificationCareStatusLike | undefined;
}): {
  id: string;
  kind: "documentation_pending";
  title: string;
  message: string;
  timestamp: string;
  href: string;
  tone: "attention";
} | null {
  if (
    params.appointment.status !== "completed" &&
    params.appointment.status !== "confirmed"
  ) {
    return null;
  }

  if (getTimestampMs(params.appointment.starts_at) > Date.now()) {
    return null;
  }

  const hasCompleteWorkflow =
    hasStructuredConsultationNoteContent(params.note) &&
    params.careStatus?.latest_appointment_id === params.appointment.id;

  if (hasCompleteWorkflow) {
    return null;
  }

  const missingParts: string[] = [];

  if (!hasStructuredConsultationNoteContent(params.note)) {
    missingParts.push("structured notes");
  }

  if (params.careStatus?.latest_appointment_id !== params.appointment.id) {
    missingParts.push("care status");
  }

  return {
    id: `doctor-documentation-${params.appointment.id}`,
    kind: "documentation_pending",
    title: "Consultation documentation pending",
    message: `${params.patientName}'s consultation still needs ${missingParts.join(" and ")} updates.`,
    timestamp: params.appointment.starts_at,
    href: `/doctor/consultations/${params.appointment.id}`,
    tone: "attention",
  };
}

export function buildDoctorPatientAttentionNotification(params: {
  patientUserId: string;
  patientName: string;
  latestAppointment: NotificationAppointmentLike | null;
  careStatus: NotificationCareStatusLike | undefined;
  chat: NotificationChatLike | undefined;
  dueFollowUpCount: number;
}): {
  id: string;
  kind: "patient_attention";
  title: string;
  message: string;
  timestamp: string;
  href: string;
  tone: "attention";
} | null {
  const reasons: string[] = [];

  if (params.careStatus?.care_status === "high_attention") {
    reasons.push("care status is set to high attention");
  }

  if (params.chat?.latest_chat_escalation) {
    reasons.push("Saheli recommended escalation");
  }

  if (isHighSeverityChat(params.chat?.latest_chat_severity)) {
    reasons.push(
      `latest Saheli severity is ${params.chat?.latest_chat_severity}`,
    );
  }

  if (reasons.length === 0 || !params.latestAppointment) {
    return null;
  }

  if (params.dueFollowUpCount > 0) {
    reasons.push(
      `${params.dueFollowUpCount} follow-up task${params.dueFollowUpCount === 1 ? "" : "s"} overdue`,
    );
  }

  return {
    id: `doctor-patient-attention-${params.patientUserId}`,
    kind: "patient_attention",
    title: "Patient needs attention",
    message: `${params.patientName} requires review because ${reasons.join(", ")}.`,
    timestamp:
      pickLatestTimestamp([
        params.chat?.last_chat_activity_at,
        params.careStatus?.last_reviewed_at,
        params.latestAppointment.updated_at,
      ]) ?? params.latestAppointment.updated_at,
    href: `/doctor/consultations/${params.latestAppointment.id}`,
    tone: "attention",
  };
}
