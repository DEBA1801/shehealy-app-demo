import type {
  PatientAccessStatus,
  PatientDuplicateStatus,
  PatientOutreachStatus,
  PatientRiskStatus,
  PatientSupportToggleStatus,
} from '@/src/features/patient/lib/patientAdminControls';
import { computeAgeFromDateOfBirth, formatPatientGenderLabel } from '@/src/features/patient/lib/patientProfile';

export type AdminPatientView =
  | 'all'
  | 'active'
  | 'safety'
  | 'manual_review'
  | 'suspended';

export type AdminPatientMutationAction =
  | 'suspend_access'
  | 'restore_access'
  | 'pause_bookings'
  | 'resume_bookings'
  | 'pause_chat'
  | 'resume_chat'
  | 'require_manual_review'
  | 'clear_manual_review'
  | 'flag_risk'
  | 'resolve_risk'
  | 'flag_duplicate'
  | 'clear_duplicate'
  | 'update_outreach_status'
  | 'cancel_appointment'
  | 'retry_notification';

export type AdminPatientControlsSnapshot = {
  access_status: PatientAccessStatus;
  access_reason: string | null;
  bookings_status: PatientSupportToggleStatus;
  bookings_reason: string | null;
  chat_status: PatientSupportToggleStatus;
  chat_reason: string | null;
  manual_review_required: boolean;
  manual_review_reason: string | null;
  outreach_status: PatientOutreachStatus;
  outreach_note: string | null;
  risk_status: PatientRiskStatus;
  risk_reason: string | null;
  duplicate_status: PatientDuplicateStatus;
  duplicate_reason: string | null;
  updated_at: string | null;
};

export type AdminPatientListItem = {
  user_id: string;
  full_name: string;
  email: string | null;
  photo_url: string | null;
  created_at: string | null;
  last_activity_at: string | null;
  consultation_profile_complete: boolean;
  missing_profile_fields: string[];
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  active_chat_count: number;
  upcoming_appointment_count: number;
  failed_notification_count: number;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  controls: AdminPatientControlsSnapshot;
};

export type AdminPatientConsultationItem = {
  id: string;
  doctor_name: string;
  starts_at: string;
  status: string;
  patient_cancellation_requested_at: string | null;
  consultation_mode: string;
  payment_status: string | null;
  payment_source_label: string | null;
  booking_notes: string | null;
};

export type AdminPatientNotificationItem = {
  id: string;
  template_key: string;
  subject: string | null;
  queue_status: string;
  delivery_status: string;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
  to_email: string;
};

export type AdminPatientRiskSignal = {
  id: string;
  source: 'chat' | 'assessment' | 'case';
  title: string;
  summary: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: string;
};

export type AdminPatientCaseSummary = {
  id: string | null;
  status: 'open' | 'in_progress' | 'resolved' | 'none';
  priority: 'low' | 'medium' | 'high' | 'urgent' | null;
  updated_at: string | null;
};

export type AdminPatientRecord = {
  user_id: string;
  full_name: string;
  email: string | null;
  photo_url: string | null;
  created_at: string | null;
  updated_at: string | null;
  last_activity_at: string | null;
  age: number | null;
  gender_label: string | null;
  phone_number: string | null;
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  consultation_profile_complete: boolean;
  missing_profile_fields: string[];
  controls: AdminPatientControlsSnapshot;
  metrics: {
    completed_assessments: number;
    active_chats: number;
    total_appointments: number;
    upcoming_appointments: number;
    failed_notifications: number;
  };
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
};

export type AdminPatientDetail = {
  patient: AdminPatientRecord;
  consultations: AdminPatientConsultationItem[];
  notifications: AdminPatientNotificationItem[];
  risk_signals: AdminPatientRiskSignal[];
  safety_case: AdminPatientCaseSummary;
  notes: import('@/src/features/admin/lib/adminDoctors').AdminNoteRecord[];
  recent_actions: import('@/src/features/admin/lib/adminDoctors').AdminActionLogRecord[];
};

export type AdminPatientsResponse =
  | {
      items: AdminPatientListItem[];
      summary: Record<AdminPatientView, number>;
      page: number;
      limit: number;
      total: number;
      has_more: boolean;
      status: AdminPatientView;
      search: string;
    }
  | { success: true }
  | { error: string };

export function normalizeAdminPatientView(
  value: string | null | undefined
): AdminPatientView {
  switch (value) {
    case 'active':
    case 'safety':
    case 'manual_review':
    case 'suspended':
      return value;
    default:
      return 'all';
  }
}

export function formatAdminPatientAccessStatus(
  controls: Pick<AdminPatientControlsSnapshot, 'access_status'>
): string {
  return controls.access_status === 'suspended' ? 'Access paused' : 'Active';
}

export function formatAdminPatientSafetyStatus(
  controls: Pick<AdminPatientControlsSnapshot, 'manual_review_required' | 'risk_status'>
): string {
  if (controls.risk_status === 'flagged') {
    return 'Urgent review';
  }

  if (controls.manual_review_required) {
    return 'Manual review';
  }

  return 'Clear';
}

export function formatAdminPatientDemographics(params: {
  dateOfBirth: string | null;
  gender: string | null;
  genderSelfDescribe?: string | null;
}): { age: number | null; genderLabel: string | null } {
  return {
    age: computeAgeFromDateOfBirth(params.dateOfBirth),
    genderLabel: formatPatientGenderLabel(
      params.gender as Parameters<typeof formatPatientGenderLabel>[0],
      params.genderSelfDescribe
    ),
  };
}
