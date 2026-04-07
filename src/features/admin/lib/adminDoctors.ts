import type { DoctorConsultationMode } from "@/src/shared/lib/doctors";
import type { AppointmentStatus } from "@/src/shared/lib/appointments";
import type { DoctorCareStatus } from "@/src/features/doctor/lib/doctorPortal";
import type {
  EmailDeliveryStatus,
  EmailNotificationDetail,
  EmailNotificationEventRecord,
  EmailNotificationListItem,
  EmailProviderEventType,
  EmailQueueStatus,
  EmailRecipientRole,
  EmailRecipientSuppressionRecord,
  EmailTemplateKey,
} from "@/src/shared/lib/notifications/types";

export type AdminEntityType = "doctor" | "patient" | "appointment";

export type AdminCaseStatus = "open" | "in_progress" | "resolved";

export type AdminCasePriority = "low" | "medium" | "high" | "urgent";

export type AdminNoteRecord = {
  id: string;
  entity_type: AdminEntityType;
  entity_id: string;
  note_text: string;
  created_at: string;
  updated_at: string;
  author: {
    id: string;
    email: string | null;
    full_name: string | null;
  };
};

export type AdminActionLogRecord = {
  id: string;
  action_type: string;
  entity_type: AdminEntityType;
  entity_id: string;
  target_user_id: string | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  actor: {
    id: string;
    email: string | null;
    full_name: string | null;
  };
};

export type AdminCaseRecord = {
  id: string;
  entity_type: AdminEntityType;
  entity_id: string;
  queue_type: "patient_risk" | "appointment_exception" | "doctor_review";
  status: AdminCaseStatus;
  priority: AdminCasePriority;
  assigned_admin_user_id: string | null;
  assigned_admin_name: string | null;
  acknowledged_at: string | null;
  escalated_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminQueuePreviewItem = {
  id: string;
  title: string;
  meta: string;
  href: string;
  tone: "default" | "attention" | "positive";
};

export type AdminDashboardMetric = {
  id:
    | "pending_doctors"
    | "visible_doctors"
    | "high_risk_patients"
    | "overdue_follow_ups"
    | "appointment_exceptions"
    | "notes_missing";
  label: string;
  value: number;
  meta: string;
  href: string;
};

export type AdminDashboardResponse = {
  generated_at: string;
  metrics: AdminDashboardMetric[];
  queue_previews: {
    pending_doctors: AdminQueuePreviewItem[];
    high_risk_patients: AdminQueuePreviewItem[];
    appointment_exceptions: AdminQueuePreviewItem[];
  };
};

export type AdminDoctorPerformanceSummary = {
  assigned_patients_count: number;
  available_slots_count: number;
  requested_appointments_count: number;
  confirmed_appointments_count: number;
  completed_appointments_count: number;
  cancelled_appointments_count: number;
  no_show_appointments_count: number;
  notes_missing_count: number;
  overdue_follow_ups_count: number;
};

export type AdminDoctorReadiness = {
  ready_for_directory: boolean;
  missing_fields: string[];
};

export type AdminDoctorRecord = {
  user_id: string;
  full_name: string;
  slug: string;
  photo_path: string | null;
  license_number: string;
  years_experience: number;
  bio: string;
  languages: string[];
  consultation_modes: DoctorConsultationMode[];
  verification_status: "pending" | "verified" | "rejected";
  verified_at: string | null;
  is_accepting_patients: boolean;
  terminated: boolean;
  fee_amount: number | null;
  fee_currency: string | null;
  admin_review_reason: string | null;
  admin_reviewed_by: string | null;
  admin_reviewed_at: string | null;
  specialization_names: string[];
  readiness: AdminDoctorReadiness;
  performance: AdminDoctorPerformanceSummary;
};

export type AdminDoctorListItem = {
  user_id: string;
  full_name: string;
  slug: string;
  license_number: string;
  verification_status: "pending" | "verified" | "rejected";
  is_accepting_patients: boolean;
  terminated: boolean;
  admin_review_reason: string | null;
  specialization_names: string[];
  readiness: AdminDoctorReadiness;
  notes_missing_count: number;
  overdue_follow_ups_count: number;
  fee_amount: number | null;
  fee_currency: string | null;
};

export type AdminDoctorDetail = {
  doctor: AdminDoctorRecord;
  available_slots: Array<{
    id: string;
    starts_at: string;
    ends_at: string;
    mode: DoctorConsultationMode;
    location_label: string | null;
  }>;
  notes: AdminNoteRecord[];
  recent_actions: AdminActionLogRecord[];
};

export type AdminPatientRiskItem = {
  patient_user_id: string;
  patient_name: string;
  patient_email: string | null;
  patient_age: number | null;
  patient_gender: string | null;
  latest_assessment_summary: string | null;
  latest_assessment_at: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  latest_chat_at: string | null;
  care_status: DoctorCareStatus | null;
  next_review_due_at: string | null;
  due_follow_up_count: number;
  no_show_appointments_count: number;
  last_appointment_at: string | null;
  risk_reasons: string[];
  priority: AdminCasePriority;
  case_record: AdminCaseRecord | null;
};

export type AdminPatientDetail = {
  patient: {
    user_id: string;
    full_name: string;
    email: string | null;
    profile_complete: boolean;
    consultation_profile_missing_fields: string[];
    age: number | null;
    gender: string | null;
    phone_number: string | null;
    latest_assessment_summary: string | null;
    latest_assessment_at: string | null;
    latest_chat_severity: string | null;
    latest_chat_escalation: boolean;
    latest_chat_at: string | null;
    care_status: DoctorCareStatus | null;
    next_review_due_at: string | null;
    due_follow_up_count: number;
    no_show_appointments_count: number;
    risk_reasons: string[];
    priority: AdminCasePriority;
  };
  case_record: AdminCaseRecord | null;
  dashboard: {
    assessments: number;
    chats: number;
    appointments: number;
    upcoming_appointments: number;
    past_appointments: number;
  };
  consultations: Array<{
    appointment_id: string;
    doctor_name: string;
    starts_at: string;
    status: AppointmentStatus;
    consultation_mode: DoctorConsultationMode;
    has_consultation_note: boolean;
    href: string;
  }>;
  recent_activity: Array<{
    id: string;
    title: string;
    description: string;
    timestamp: string;
    href: string | null;
    kind: string;
  }>;
  notes: AdminNoteRecord[];
  recent_actions: AdminActionLogRecord[];
};

export type AdminAppointmentIssue =
  | "cancelled"
  | "no_show"
  | "unassigned"
  | "needs_reassignment"
  | "needs_note_follow_through";

export type AdminAppointmentQueueItem = {
  appointment_id: string;
  patient_user_id: string;
  patient_name: string;
  patient_email: string | null;
  doctor_user_id: string;
  doctor_name: string;
  doctor_slug: string | null;
  starts_at: string;
  ends_at: string | null;
  consultation_mode: DoctorConsultationMode;
  status: AppointmentStatus;
  booking_notes: string | null;
  issue_types: AdminAppointmentIssue[];
  issue_summary: string;
  case_record: AdminCaseRecord | null;
};

export type AdminAppointmentDetail = {
  appointment: AdminAppointmentQueueItem & {
    consultation_note: {
      note_text: string | null;
      prescription_text: string | null;
      follow_up_plan: string | null;
      updated_at: string | null;
    } | null;
  };
  eligible_doctors: Array<{
    user_id: string;
    full_name: string;
    slug: string;
    verification_status: "pending" | "verified" | "rejected";
    is_accepting_patients: boolean;
    available_slots: Array<{
      id: string;
      starts_at: string;
      ends_at: string;
      mode: DoctorConsultationMode;
    }>;
  }>;
  notes: AdminNoteRecord[];
  recent_actions: AdminActionLogRecord[];
};

export type AdminAppointmentMutationRequest = {
  status?: AppointmentStatus;
  reason?: string | null;
};

export type AdminAuditLogFilter = {
  actor?: string | null;
  entity_type?: AdminEntityType | "all" | null;
  action_type?: string | null;
  open_only?: boolean | null;
};

export type AdminAuditCaseItem = {
  id: string;
  entity_type: AdminEntityType;
  entity_id: string;
  title: string;
  href: string;
  case_record: AdminCaseRecord | null;
  latest_action_at: string;
  actions: AdminActionLogRecord[];
};

export type AdminAuditLogListResponse = {
  items: AdminAuditCaseItem[];
  total_actions: number;
  total_cases: number;
};

export type AdminDoctorsResponse =
  | {
      items: AdminDoctorListItem[];
      summary: Record<AdminDoctorView, number>;
      page: number;
      limit: number;
      total: number;
      has_more: boolean;
      status: AdminDoctorView;
      search: string;
    }
  | { success: true }
  | { error: string };

export type AdminDoctorView =
  | "all"
  | "pending"
  | "verified"
  | "rejected"
  | "terminated";

export type AdminPatientRiskView =
  | "all"
  | "urgent"
  | "high"
  | "open"
  | "resolved"
  | "owned_by_me"
  | "unowned";

export type AdminAppointmentView =
  | "all"
  | "cancelled"
  | "no_show"
  | "unassigned"
  | "needs_reassignment"
  | "needs_note_follow_through"
  | "owned_by_me"
  | "unowned";

export type AdminEmailView =
  | "all"
  | EmailQueueStatus
  | "delivered"
  | "bounced"
  | "complained"
  | "suppressed";

export type AdminEmailListResponse = {
  items: EmailNotificationListItem[];
};

export type AdminEmailSuppressionsResponse = {
  items: EmailRecipientSuppressionRecord[];
};

export type AdminEmailDetailResponse = EmailNotificationDetail;

const feeFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const adminDateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

export function normalizeAdminDoctorView(
  value: string | null | undefined,
): AdminDoctorView {
  switch (value) {
    case "pending":
    case "verified":
    case "rejected":
    case "terminated":
      return value;
    default:
      return "all";
  }
}

export function normalizeAdminPatientRiskView(
  value: string | null | undefined,
): AdminPatientRiskView {
  switch (value) {
    case "urgent":
    case "high":
    case "open":
    case "resolved":
    case "owned_by_me":
    case "unowned":
      return value;
    default:
      return "all";
  }
}

export function normalizeAdminAppointmentView(
  value: string | null | undefined,
): AdminAppointmentView {
  switch (value) {
    case "cancelled":
    case "no_show":
    case "unassigned":
    case "needs_reassignment":
    case "needs_note_follow_through":
    case "owned_by_me":
    case "unowned":
      return value;
    default:
      return "all";
  }
}

export function normalizeAdminEmailView(
  value: string | null | undefined,
): AdminEmailView {
  switch (value) {
    case "pending":
    case "processing":
    case "sent":
    case "failed":
    case "cancelled":
    case "delivered":
    case "bounced":
    case "complained":
    case "suppressed":
      return value;
    default:
      return "all";
  }
}

export function matchesAdminDoctorView(
  doctor: Pick<AdminDoctorListItem, "terminated" | "verification_status">,
  view: AdminDoctorView,
): boolean {
  if (view === "all") {
    return true;
  }

  if (view === "terminated") {
    return doctor.terminated;
  }

  return !doctor.terminated && doctor.verification_status === view;
}

export function matchesAdminPatientRiskView(
  patient: AdminPatientRiskItem,
  view: AdminPatientRiskView,
  currentAdminUserId?: string | null,
): boolean {
  switch (view) {
    case "urgent":
      return patient.priority === "urgent";
    case "high":
      return patient.priority === "high" || patient.priority === "urgent";
    case "open":
      return patient.case_record?.status !== "resolved";
    case "resolved":
      return patient.case_record?.status === "resolved";
    case "owned_by_me":
      return Boolean(
        currentAdminUserId &&
        patient.case_record?.assigned_admin_user_id === currentAdminUserId,
      );
    case "unowned":
      return !patient.case_record?.assigned_admin_user_id;
    default:
      return true;
  }
}

export function matchesAdminAppointmentView(
  appointment: AdminAppointmentQueueItem,
  view: AdminAppointmentView,
  currentAdminUserId?: string | null,
): boolean {
  if (view === "all") {
    return true;
  }

  if (view === "owned_by_me") {
    return Boolean(
      currentAdminUserId &&
      appointment.case_record?.assigned_admin_user_id === currentAdminUserId,
    );
  }

  if (view === "unowned") {
    return !appointment.case_record?.assigned_admin_user_id;
  }

  return appointment.issue_types.includes(view);
}

export function matchesAdminEmailView(
  notification: EmailNotificationListItem,
  view: AdminEmailView,
): boolean {
  if (view === "all") {
    return true;
  }

  if (
    view === "pending" ||
    view === "processing" ||
    view === "sent" ||
    view === "failed" ||
    view === "cancelled"
  ) {
    return notification.queue_status === view;
  }

  return notification.delivery_status === view;
}

export function formatAdminDoctorStatus(
  doctor: Pick<AdminDoctorListItem, "terminated" | "verification_status">,
): string {
  if (doctor.terminated) {
    return "Access terminated";
  }

  switch (doctor.verification_status) {
    case "pending":
      return "Pending review";
    case "verified":
      return "Approved";
    case "rejected":
      return "Needs changes";
    default:
      return doctor.verification_status;
  }
}

export function getAdminDoctorDirectoryLabel(
  doctor: Pick<
    AdminDoctorListItem,
    "terminated" | "is_accepting_patients" | "readiness" | "verification_status"
  >,
): string {
  if (doctor.terminated) {
    return "Access disabled";
  }

  if (!doctor.is_accepting_patients) {
    return "Hidden from directory";
  }

  if (!doctor.readiness.ready_for_directory) {
    return "Profile incomplete";
  }

  if (doctor.verification_status === "verified") {
    return "Visible in directory";
  }

  if (doctor.verification_status === "pending") {
    return "Awaiting verification";
  }

  return "Verification follow-up needed";
}

export function formatAdminDoctorFee(
  doctor: Pick<AdminDoctorRecord, "fee_amount" | "fee_currency">,
): string {
  if (!doctor.fee_amount || !doctor.fee_currency) {
    return "Not listed";
  }

  return `${doctor.fee_currency} ${feeFormatter.format(doctor.fee_amount)}`;
}

export function formatAdminDateTime(value: string | null | undefined): string {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return `${adminDateTimeFormatter.format(date)} UTC`;
}

export function getAdminDoctorSearchHaystack(
  doctor: Pick<
    AdminDoctorListItem,
    | "full_name"
    | "slug"
    | "license_number"
    | "verification_status"
    | "specialization_names"
  >,
): string {
  return [
    doctor.full_name,
    doctor.slug,
    doctor.license_number,
    doctor.verification_status,
    ...doctor.specialization_names,
  ]
    .join(" ")
    .toLowerCase();
}

export function getAdminPatientSearchHaystack(
  patient: Pick<
    AdminPatientRiskItem,
    | "patient_name"
    | "patient_email"
    | "latest_chat_severity"
    | "care_status"
    | "risk_reasons"
  >,
): string {
  return [
    patient.patient_name,
    patient.patient_email ?? "",
    patient.latest_chat_severity ?? "",
    patient.care_status ?? "",
    ...patient.risk_reasons,
  ]
    .join(" ")
    .toLowerCase();
}

export function getAdminAppointmentSearchHaystack(
  appointment: Pick<
    AdminAppointmentQueueItem,
    | "patient_name"
    | "doctor_name"
    | "doctor_slug"
    | "status"
    | "issue_summary"
    | "booking_notes"
  >,
): string {
  return [
    appointment.patient_name,
    appointment.doctor_name,
    appointment.doctor_slug ?? "",
    appointment.status,
    appointment.issue_summary,
    appointment.booking_notes ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

export function formatAdminCasePriority(priority: AdminCasePriority): string {
  switch (priority) {
    case "urgent":
      return "Urgent";
    case "high":
      return "High";
    case "medium":
      return "Medium";
    case "low":
      return "Low";
    default:
      return priority;
  }
}

export function formatAdminCaseStatus(status: AdminCaseStatus): string {
  switch (status) {
    case "open":
      return "Open";
    case "in_progress":
      return "In progress";
    case "resolved":
      return "Resolved";
    default:
      return status;
  }
}

export function formatAdminAppointmentIssue(
  issue: AdminAppointmentIssue,
): string {
  switch (issue) {
    case "cancelled":
      return "Cancelled";
    case "no_show":
      return "No-show";
    case "unassigned":
      return "Unassigned";
    case "needs_reassignment":
      return "Needs reassignment";
    case "needs_note_follow_through":
      return "Missing consultation note";
    default:
      return issue;
  }
}

export function formatEmailQueueStatus(status: EmailQueueStatus): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "processing":
      return "Processing";
    case "sent":
      return "Sent to provider";
    case "failed":
      return "Failed";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

export function formatEmailDeliveryStatus(status: EmailDeliveryStatus): string {
  switch (status) {
    case "queued":
      return "Queued";
    case "sent":
      return "Sent";
    case "delivered":
      return "Delivered";
    case "bounced":
      return "Bounced";
    case "complained":
      return "Complained";
    case "suppressed":
      return "Suppressed";
    case "unknown":
      return "Unknown";
    default:
      return status;
  }
}

export function formatEmailTemplateKey(templateKey: EmailTemplateKey): string {
  switch (templateKey) {
    case "doctor_review_submitted":
      return "Doctor review submitted";
    case "doctor_review_approved":
      return "Doctor review approved";
    case "doctor_review_changes_requested":
      return "Doctor changes requested";
    case "doctor_review_rejected":
      return "Doctor review rejected";
    case "doctor_access_restored":
      return "Doctor access restored";
    case "doctor_access_terminated":
      return "Doctor access terminated";
    case "doctor_review_required":
      return "Doctor review required";
    case "appointment_requested":
      return "Appointment requested";
    case "doctor_appointment_requested":
      return "Doctor appointment requested";
    case "appointment_status_changed":
      return "Appointment status changed";
    case "doctor_appointment_status_changed":
      return "Doctor appointment status changed";
    case "appointment_rescheduled":
      return "Appointment rescheduled";
    case "appointment_reminder":
      return "Appointment reminder";
    case "consultation_note_available":
      return "Consultation note available";
    case "follow_up_reminder":
      return "Follow-up reminder";
    case "urgent_patient_case_opened":
      return "Urgent patient case opened";
    case "appointment_exception_opened":
      return "Appointment exception opened";
    default:
      return templateKey;
  }
}

export function formatEmailRecipientRole(role: EmailRecipientRole): string {
  switch (role) {
    case "doctor":
      return "Doctor";
    case "patient":
      return "Patient";
    case "admin":
      return "Admin";
    default:
      return role;
  }
}

export function formatEmailProviderEventType(
  eventType: EmailProviderEventType | string,
): string {
  switch (eventType) {
    case "email.sent":
      return "Provider accepted send";
    case "email.delivered":
      return "Delivered";
    case "email.bounced":
      return "Bounced";
    case "email.complained":
      return "Complaint received";
    case "email.suppressed":
      return "Suppressed by provider";
    case "email.failed":
      return "Provider failed send";
    case "internal.suppressed":
      return "Blocked by local suppression";
    case "internal.replayed":
      return "Replayed by admin";
    case "internal.sent":
      return "Sent by dispatcher";
    default:
      return eventType;
  }
}

export function getAdminEmailSearchHaystack(
  notification: Pick<
    EmailNotificationListItem,
    "to_email" | "subject" | "template_key" | "queue_status" | "delivery_status"
  >,
): string {
  return [
    notification.to_email,
    notification.subject ?? "",
    notification.template_key,
    notification.queue_status,
    notification.delivery_status,
  ]
    .join(" ")
    .toLowerCase();
}
