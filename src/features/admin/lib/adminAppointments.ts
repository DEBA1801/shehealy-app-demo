import type {
  AppointmentPaymentStatus,
  AppointmentPaymentSummary,
} from '@/src/shared/lib/payments/appointmentPayments';
import type { DoctorConsultationMode } from '@/src/shared/lib/doctors';

export type AdminAppointmentStatus =
  | 'payment_pending'
  | 'payment_failed'
  | 'payment_expired'
  | 'requested'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type AdminAppointmentStatusFilter =
  | 'all'
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

export type AdminAppointmentParty = {
  user_id: string;
  full_name: string;
  email: string | null;
};

export type AdminAppointmentListItem = {
  id: string;
  patient: AdminAppointmentParty;
  doctor: AdminAppointmentParty & {
    slug: string | null;
  };
  starts_at: string;
  ends_at: string | null;
  consultation_mode: DoctorConsultationMode;
  status: AdminAppointmentStatus;
  booking_notes: string | null;
  created_at: string;
  updated_at: string;
  final_price_amount: number | null;
  currency: string | null;
  discount_coupon_code: string | null;
  payment_status: AppointmentPaymentStatus | null;
};

export type AdminAppointmentDetail = AdminAppointmentListItem & {
  slot_id: string | null;
  booked_at: string | null;
  base_price_amount: number | null;
  discount_amount: number | null;
  discount_type: 'percentage' | 'flat' | null;
  discount_value: number | null;
  payment: AppointmentPaymentSummary | null;
  patient: AdminAppointmentParty & {
    created_at: string | null;
    phone_number: string | null;
    gender: string | null;
    date_of_birth: string | null;
  };
  doctor: AdminAppointmentParty & {
    slug: string | null;
    title: string | null;
    specialization: string | null;
    experience_years: number | null;
    city: string | null;
    fee_amount: number | null;
    fee_currency: string | null;
  };
  consultation_note: {
    note_text: string | null;
    prescription_text: string | null;
    follow_up_plan: string | null;
    presenting_concern: string | null;
    clinical_observations: string | null;
    care_plan: string | null;
    follow_up_at: string | null;
    updated_at: string | null;
  } | null;
};

export type AdminAppointmentSummary = Record<AdminAppointmentStatusFilter, number>;

export type AdminAppointmentsResponse =
  | {
      items: AdminAppointmentListItem[];
      summary: AdminAppointmentSummary;
      page: number;
      limit: number;
      total: number;
      has_more: boolean;
      status: AdminAppointmentStatusFilter;
    }
  | { error: string };

export function normalizeAdminAppointmentStatusFilter(
  value: string | null | undefined
): AdminAppointmentStatusFilter {
  switch (value) {
    case 'pending':
    case 'confirmed':
    case 'completed':
    case 'cancelled':
      return value;
    default:
      return 'all';
  }
}

export function getAdminAppointmentStatusLabel(status: AdminAppointmentStatus): string {
  return status.replace(/_/g, ' ');
}

export function getAdminAppointmentStatusFilterLabel(
  status: AdminAppointmentStatusFilter
): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'confirmed':
      return 'Confirmed';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'all':
    default:
      return 'All';
  }
}

export function getAdminAppointmentStatusFilterStatuses(
  status: AdminAppointmentStatusFilter
): AdminAppointmentStatus[] | null {
  switch (status) {
    case 'pending':
      return ['payment_pending', 'payment_failed', 'payment_expired', 'requested'];
    case 'confirmed':
      return ['confirmed'];
    case 'completed':
      return ['completed'];
    case 'cancelled':
      return ['cancelled', 'no_show'];
    case 'all':
    default:
      return null;
  }
}

