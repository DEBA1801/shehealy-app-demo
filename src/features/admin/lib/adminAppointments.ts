import type {
  AppointmentPaymentStatus,
  AppointmentPaymentSummary,
} from "@/src/shared/lib/payments/appointmentPayments";
import type { HealerConsultationMode } from "@/src/shared/lib/healers";

export type AdminAppointmentStatus =
  | "payment_pending"
  | "payment_failed"
  | "payment_expired"
  | "requested"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";

export type AdminAppointmentStatusFilter =
  | "all"
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "cancellation_requests";

export type AdminAppointmentParty = {
  user_id: string;
  full_name: string;
  email: string | null;
};

export type AdminAppointmentListItem = {
  id: string;
  healie: AdminAppointmentParty;
  healer: AdminAppointmentParty & {
    slug: string | null;
  };
  starts_at: string;
  ends_at: string | null;
  consultation_mode: HealerConsultationMode;
  status: AdminAppointmentStatus;
  healie_cancellation_requested_at: string | null;
  booking_notes: string | null;
  created_at: string;
  updated_at: string;
  final_price_amount: number | null;
  currency: string | null;
  discount_coupon_code: string | null;
  payment_status: AppointmentPaymentStatus | null;
  pending_cancellation_request: AdminAppointmentCancellationRequestSummary | null;
};

export type AdminAppointmentCancellationRequestStatus =
  | "pending_review"
  | "approved"
  | "declined"
  | "withdrawn";

export type AdminAppointmentCancellationActor =
  | "healie"
  | "healer"
  | "admin"
  | "system";

export type AdminAppointmentRefundStatus =
  | "not_required"
  | "pending"
  | "initiated"
  | "completed"
  | "failed";

export type AdminAppointmentCancellationRequestSummary = {
  id: string;
  requested_by_role: Exclude<AdminAppointmentCancellationActor, "system">;
  request_reason: string | null;
  status: AdminAppointmentCancellationRequestStatus;
  requested_at: string;
  reviewed_at: string | null;
  admin_decision_reason: string | null;
};

export type AdminAppointmentCancellationRequestEvent = {
  id: string;
  actor_role: AdminAppointmentCancellationActor;
  event_type: string;
  event_note: string | null;
  created_at: string;
};

export type AdminAppointmentRefundRecord = {
  id: string;
  request_id: string | null;
  appointment_id: string;
  payment_id: string | null;
  refund_status: AdminAppointmentRefundStatus;
  amount_subunits: number | null;
  currency: string;
  provider: string;
  provider_payment_id: string | null;
  provider_status: string | null;
  provider_refund_id: string | null;
  idempotency_key: string | null;
  speed_requested: string | null;
  speed_processed: string | null;
  admin_notes: string | null;
  processed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminAppointmentCancellationRequestDetail =
  AdminAppointmentCancellationRequestSummary & {
    events: AdminAppointmentCancellationRequestEvent[];
    refunds: AdminAppointmentRefundRecord[];
  };

export type AdminAppointmentDetail = AdminAppointmentListItem & {
  slot_id: string | null;
  booked_at: string | null;
  base_price_amount: number | null;
  discount_amount: number | null;
  discount_type: "percentage" | "flat" | null;
  discount_value: number | null;
  payment: AppointmentPaymentSummary | null;
  healie: AdminAppointmentParty & {
    photo_url: string | null;
    created_at: string | null;
    phone_number: string | null;
    gender: string | null;
    date_of_birth: string | null;
  };
  healer: AdminAppointmentParty & {
    slug: string | null;
    photo_url: string | null;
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
  cancellation_requests: AdminAppointmentCancellationRequestDetail[];
};

export type AdminAppointmentSummary = Record<
  AdminAppointmentStatusFilter,
  number
>;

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

export function isAdminLegacyFreeRequestedAppointment(params: {
  status: string;
  finalPriceAmount: number | null;
  basePriceAmount: number | null;
  hasPayment: boolean;
}): boolean {
  const amount = params.finalPriceAmount ?? params.basePriceAmount;

  return (
    params.status === 'requested' &&
    !params.hasPayment &&
    amount !== null &&
    amount <= 0
  );
}

export function normalizeAdminAppointmentStatusFilter(
  value: string | null | undefined,
): AdminAppointmentStatusFilter {
  switch (value) {
    case "pending":
    case "confirmed":
    case "completed":
    case "cancelled":
      return value;
    case "cancellation_requests":
      return value;
    default:
      return "all";
  }
}

export function getAdminAppointmentStatusLabel(
  status: AdminAppointmentStatus,
): string {
  return status.replace(/_/g, " ");
}

export function getAdminAppointmentStatusFilterLabel(
  status: AdminAppointmentStatusFilter,
): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "confirmed":
      return "Confirmed";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    case "cancellation_requests":
      return "Cancellation requests";
    case "all":
    default:
      return "All";
  }
}

export function getAdminAppointmentStatusFilterStatuses(
  status: AdminAppointmentStatusFilter,
): AdminAppointmentStatus[] | null {
  switch (status) {
    case "pending":
      return [
        "payment_pending",
        "payment_failed",
        "payment_expired",
        "requested",
      ];
    case "confirmed":
      return ["confirmed"];
    case "completed":
      return ["completed"];
    case "cancelled":
      return ["cancelled", "no_show"];
    case "cancellation_requests":
      return null;
    case "all":
    default:
      return null;
  }
}
