import type {
  HealieAccessStatus,
  HealieDuplicateStatus,
  HealieOutreachStatus,
  HealieRiskStatus,
  HealieSupportToggleStatus,
} from '@/src/features/healie/lib/healieAdminControls';
import { computeAgeFromDateOfBirth, formatHealieGenderLabel } from '@/src/features/healie/lib/healieProfile';

export type AdminHealieView =
  | 'all'
  | 'active'
  | 'safety'
  | 'manual_review'
  | 'suspended';

export type AdminHealieMutationAction =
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

export type AdminHealieControlsSnapshot = {
  access_status: HealieAccessStatus;
  access_reason: string | null;
  bookings_status: HealieSupportToggleStatus;
  bookings_reason: string | null;
  chat_status: HealieSupportToggleStatus;
  chat_reason: string | null;
  manual_review_required: boolean;
  manual_review_reason: string | null;
  outreach_status: HealieOutreachStatus;
  outreach_note: string | null;
  risk_status: HealieRiskStatus;
  risk_reason: string | null;
  duplicate_status: HealieDuplicateStatus;
  duplicate_reason: string | null;
  updated_at: string | null;
};

export type AdminHealieListItem = {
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
  controls: AdminHealieControlsSnapshot;
};

export type AdminHealieConsultationItem = {
  id: string;
  doctor_name: string;
  starts_at: string;
  status: string;
  healie_cancellation_requested_at: string | null;
  consultation_mode: string;
  payment_status: string | null;
  payment_source_label: string | null;
  booking_notes: string | null;
};

export type AdminHealieNotificationItem = {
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

export type AdminHealieRiskSignal = {
  id: string;
  source: 'chat' | 'assessment' | 'case';
  title: string;
  summary: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: string;
};

export type AdminHealieCaseSummary = {
  id: string | null;
  status: 'open' | 'in_progress' | 'resolved' | 'none';
  priority: 'low' | 'medium' | 'high' | 'urgent' | null;
  updated_at: string | null;
};

export type AdminHealieRecord = {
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
  controls: AdminHealieControlsSnapshot;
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

export type AdminHealieDetail = {
  patient: AdminHealieRecord;
  consultations: AdminHealieConsultationItem[];
  notifications: AdminHealieNotificationItem[];
  risk_signals: AdminHealieRiskSignal[];
  safety_case: AdminHealieCaseSummary;
  notes: import('@/src/features/admin/lib/adminHealers').AdminNoteRecord[];
  recent_actions: import('@/src/features/admin/lib/adminHealers').AdminActionLogRecord[];
};

export type AdminHealiesResponse =
  | {
      items: AdminHealieListItem[];
      summary: Record<AdminHealieView, number>;
      page: number;
      limit: number;
      total: number;
      has_more: boolean;
      status: AdminHealieView;
      search: string;
    }
  | { success: true }
  | { error: string };

export function normalizeAdminHealieView(
  value: string | null | undefined
): AdminHealieView {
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

export function formatAdminHealieAccessStatus(
  controls: Pick<AdminHealieControlsSnapshot, 'access_status'>
): string {
  return controls.access_status === 'suspended' ? 'Access paused' : 'Active';
}

export function formatAdminHealieSafetyStatus(
  controls: Pick<AdminHealieControlsSnapshot, 'manual_review_required' | 'risk_status'>
): string {
  if (controls.risk_status === 'flagged') {
    return 'Urgent review';
  }

  if (controls.manual_review_required) {
    return 'Manual review';
  }

  return 'Clear';
}

export function formatAdminHealieDemographics(params: {
  dateOfBirth: string | null;
  gender: string | null;
  genderSelfDescribe?: string | null;
}): { age: number | null; genderLabel: string | null } {
  return {
    age: computeAgeFromDateOfBirth(params.dateOfBirth),
    genderLabel: formatHealieGenderLabel(
      params.gender as Parameters<typeof formatHealieGenderLabel>[0],
      params.genderSelfDescribe
    ),
  };
}
