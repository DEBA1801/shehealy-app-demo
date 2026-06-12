import type { HealerConsultationMode } from '@/src/shared/lib/healers';

export type AdminEntityType = 'doctor' | 'patient' | 'admin' | 'appointment' | 'payout';
export type AdminHealerVerificationStatus = 'pending' | 'verified' | 'rejected';
export type AdminHealerMutationAction = 'terminate' | 'restore' | 'send_reminder';
export type AdminHealerView =
  | 'all'
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'terminated';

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

export type AdminHealerPerformanceSummary = {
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

export type AdminHealerReadiness = {
  ready_for_directory: boolean;
  missing_fields: string[];
};

export type AdminHealerRecord = {
  user_id: string;
  full_name: string;
  email: string | null;
  slug: string;
  photo_path: string | null;
  license_number: string;
  years_experience: number;
  bio: string;
  languages: string[];
  consultation_modes: HealerConsultationMode[];
  verification_status: AdminHealerVerificationStatus;
  verified_at: string | null;
  is_accepting_patients: boolean;
  terminated: boolean;
  fee_amount: number | null;
  fee_currency: string | null;
  admin_review_reason: string | null;
  admin_reviewed_by: string | null;
  admin_reviewed_at: string | null;
  specialization_names: string[];
  readiness: AdminHealerReadiness;
  performance: AdminHealerPerformanceSummary;
};

export type AdminHealerListItem = {
  user_id: string;
  full_name: string;
  slug: string;
  photo_path: string | null;
  license_number: string;
  verification_status: AdminHealerVerificationStatus;
  is_accepting_patients: boolean;
  terminated: boolean;
  admin_review_reason: string | null;
  specialization_names: string[];
  readiness: AdminHealerReadiness;
  notes_missing_count: number;
  overdue_follow_ups_count: number;
  fee_amount: number | null;
  fee_currency: string | null;
};

export type AdminHealerDetail = {
  doctor: AdminHealerRecord;
  available_slots: Array<{
    id: string;
    starts_at: string;
    ends_at: string;
    mode: HealerConsultationMode;
    location_label: string | null;
  }>;
  recurring_availability: {
    weekdays: number[];
    start_time: string;
    end_time: string;
    timezone: string;
    mode: HealerConsultationMode;
    location_label: string | null;
  } | null;
  notes: AdminNoteRecord[];
  recent_actions: AdminActionLogRecord[];
};

export type AdminHealersResponse =
  | {
      items: AdminHealerListItem[];
      summary: Record<AdminHealerView, number>;
      page: number;
      limit: number;
      total: number;
      has_more: boolean;
      status: AdminHealerView;
      search: string;
    }
  | { success: true }
  | { error: string };

const feeFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const adminDateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
});

export function normalizeAdminHealerView(
  value: string | null | undefined
): AdminHealerView {
  switch (value) {
    case 'pending':
    case 'verified':
    case 'rejected':
    case 'terminated':
      return value;
    default:
      return 'all';
  }
}

export function formatAdminHealerStatus(
  doctor: Pick<AdminHealerListItem, 'terminated' | 'verification_status'>
): string {
  if (doctor.terminated) {
    return 'Access terminated';
  }

  switch (doctor.verification_status) {
    case 'pending':
      return 'Pending review';
    case 'verified':
      return 'Approved';
    case 'rejected':
      return 'Needs changes';
    default:
      return doctor.verification_status;
  }
}

export function getAdminHealerDirectoryLabel(
  doctor: Pick<
    AdminHealerListItem,
    'terminated' | 'is_accepting_patients' | 'readiness' | 'verification_status'
  >
): string {
  if (doctor.terminated) {
    return 'Access disabled';
  }

  if (!doctor.is_accepting_patients) {
    return 'Hidden from directory';
  }

  if (!doctor.readiness.ready_for_directory) {
    return 'Profile incomplete';
  }

  if (doctor.verification_status === 'verified') {
    return 'Visible in directory';
  }

  if (doctor.verification_status === 'pending') {
    return 'Awaiting verification';
  }

  return 'Verification follow-up needed';
}

export function formatAdminHealerMissingFieldLabel(field: string): string {
  return field
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatAdminHealerFee(
  doctor: Pick<AdminHealerRecord, 'fee_amount' | 'fee_currency'>
): string {
  if (!doctor.fee_amount || !doctor.fee_currency) {
    return 'Not listed';
  }

  return `${doctor.fee_currency} ${feeFormatter.format(doctor.fee_amount)}`;
}

export function formatAdminDateTime(value: string | null | undefined): string {
  if (!value) {
    return 'Not available';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return `${adminDateTimeFormatter.format(date)} UTC`;
}
