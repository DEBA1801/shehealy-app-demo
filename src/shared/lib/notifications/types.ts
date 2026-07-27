import type { ReactElement } from 'react';

export type EmailTemplateKey =
  | 'healer_review_submitted'
  | 'healer_review_approved'
  | 'healer_profile_reminder'
  | 'healer_review_changes_requested'
  | 'healer_access_restored'
  | 'healer_access_terminated'
  | 'healer_review_required'
  | 'appointment_requested'
  | 'healer_appointment_requested'
  | 'appointment_status_changed'
  | 'healer_appointment_status_changed'
  | 'appointment_rescheduled'
  | 'appointment_refund_initiated'
  | 'appointment_reminder'
  | 'consultation_note_available'
  | 'healie_prescription_pdf'
  | 'follow_up_reminder'
  | 'healer_payout_processed'
  | 'healie_cancellation_requested'
  | 'appointment_cancellation_request_declined'
  | 'urgent_healie_case_opened'
  | 'appointment_exception_opened'
  | 'eiva_subscription_started'
  | 'eiva_subscription_cancelled'
  | 'eiva_subscription_rejoined'
  | 'eiva_payment_pending'
  | 'eiva_payment_halted'
  | 'eiva_payment_recovered'
  | 'admin_invitation'
  | 'contact_inquiry_submitted';

export type EmailRecipientRole = 'healer' | 'healie' | 'admin';

export type EmailQueueStatus =
  | 'pending'
  | 'processing'
  | 'sent'
  | 'failed'
  | 'cancelled';

export type EmailNotificationStatus = EmailQueueStatus;

export type EmailDeliveryStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'bounced'
  | 'complained'
  | 'suppressed'
  | 'unknown';

export type EmailProviderEventType =
  | 'email.sent'
  | 'email.delivered'
  | 'email.bounced'
  | 'email.complained'
  | 'email.suppressed'
  | 'email.failed'
  | 'internal.suppressed'
  | 'internal.replayed'
  | 'internal.sent';

export type AppointmentStatusEmailValue = 'confirmed' | 'cancelled' | 'no_show';

export type PrescriptionMedicationEmailValue = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
};

export type PrescriptionEmailEvent = 'created' | 'updated';

export type EmailNotificationPayloadMap = {
  healer_review_submitted: {
    healer_name: string;
    healer_dashboard_url: string;
  };
  healer_review_approved: {
    healer_name: string;
    healer_dashboard_url: string;
  };
  healer_profile_reminder: {
    healer_name: string;
    reminder_message: string;
    healer_onboarding_url: string;
  };
  healer_review_changes_requested: {
    healer_name: string;
    reason: string;
    healer_onboarding_url: string;
  };
  healer_access_restored: {
    healer_name: string;
    healer_dashboard_url: string;
  };
  healer_access_terminated: {
    healer_name: string;
    reason: string;
  };
  healer_review_required: {
    healer_name: string;
    healer_email: string | null;
    admin_healer_url: string;
  };
  appointment_requested: {
    healie_name: string;
    healer_name: string;
    starts_at: string;
    consultation_mode: string;
    consultation_url: string;
  };
  healer_appointment_requested: {
    healer_name: string;
    healie_name: string;
    starts_at: string;
    consultation_mode: string;
    consultation_url: string;
  };
  appointment_status_changed: {
    healie_name: string;
    healer_name: string;
    starts_at: string;
    consultation_mode: string;
    status: AppointmentStatusEmailValue;
    consultation_url: string;
  };
  healer_appointment_status_changed: {
    healer_name: string;
    healie_name: string;
    starts_at: string;
    consultation_mode: string;
    status: AppointmentStatusEmailValue;
    consultation_url: string;
  };
  appointment_rescheduled: {
    audience: 'healie' | 'healer';
    recipient_name: string;
    counterpart_name: string;
    previous_starts_at: string;
    next_starts_at: string;
    consultation_mode: string;
    consultation_url: string;
  };
  appointment_refund_initiated: {
    healie_name: string;
    starts_at: string;
    consultation_mode: string;
    refund_amount_subunits: number;
    currency: string;
    refund_status: 'initiated' | 'completed';
    provider_refund_id: string;
    consultation_url: string;
  };
  appointment_reminder: {
    audience: 'healie' | 'healer';
    recipient_name: string;
    counterpart_name: string;
    starts_at: string;
    consultation_mode: string;
    reminder_window: '24h' | '1h';
    consultation_url: string;
  };
  consultation_note_available: {
    healie_name: string;
    healer_name: string;
    starts_at: string;
    consultation_url: string;
    follow_up_plan: string | null;
  };
  healie_prescription_pdf: {
    healie_name: string;
    healer_name: string;
    prescription_event: PrescriptionEmailEvent;
    appointment_id: string;
    appointment_type: string;
    starts_at: string;
    ends_at: string | null;
    consultation_mode: string;
    location_label: string | null;
    booking_note: string | null;
    presenting_concern: string | null;
    clinical_observations: string | null;
    care_plan: string | null;
    additional_notes: string | null;
    follow_up_at: string | null;
    medications: PrescriptionMedicationEmailValue[];
    consultation_url: string;
  };
  follow_up_reminder: {
    healie_name: string;
    healer_name: string;
    due_at: string;
    follow_up_title: string;
    follow_up_notes: string | null;
    consultation_url: string;
  };
  healer_payout_processed: {
    healer_name: string;
    payout_id: string;
    paid_at: string;
    transfer_reference: string;
    healer_payout_subunits: number;
    currency: string;
    payment_count: number;
    period_from: string | null;
    period_to: string | null;
    healer_earnings_url: string;
  };
  healie_cancellation_requested: {
    healie_name: string;
    starts_at: string;
    consultation_mode: string;
    consultation_url: string;
  };
  appointment_cancellation_request_declined: {
    healie_name: string;
    healer_name: string;
    starts_at: string;
    consultation_mode: string;
    reason: string;
    consultation_url: string;
  };
  urgent_healie_case_opened: {
    healie_name: string;
    admin_healie_url: string;
    summary: string;
  };
  appointment_exception_opened: {
    healie_name: string;
    healer_name: string;
    admin_appointment_url: string;
    summary: string;
  };
  eiva_subscription_started: {
    healie_name: string;
    plan_name: string;
    amount_subunits: number;
    currency: string;
    billing_interval: string;
    subscription_id: string;
    started_at: string;
    next_billing_at: string | null;
    manage_url: string;
  };
  eiva_subscription_cancelled: {
    healie_name: string;
    plan_name: string;
    subscription_id: string;
    access_ends_at: string | null;
    manage_url: string;
  };
  eiva_subscription_rejoined: {
    healie_name: string;
    plan_name: string;
    amount_subunits: number;
    currency: string;
    billing_interval: string;
    subscription_id: string;
    next_billing_at: string | null;
    manage_url: string;
  };
  eiva_payment_pending: {
    healie_name: string;
    plan_name: string;
    grace_ends_at: string;
    manage_url: string;
  };
  eiva_payment_halted: {
    healie_name: string;
    plan_name: string;
    recovery_cancel_at: string;
    manage_url: string;
  };
  eiva_payment_recovered: {
    healie_name: string;
    plan_name: string;
    manage_url: string;
  };
  admin_invitation: {
    invitee_name: string;
    inviter_name: string;
    invite_url: string;
    expires_at: string;
  };
  contact_inquiry_submitted: {
    name: string;
    email: string;
    country_code: string;
    phone_number: string;
    subject: string;
    remarks: string;
    submitted_at: string;
  };
};

export type QueueEmailNotificationInput<
  TTemplateKey extends EmailTemplateKey = EmailTemplateKey,
> = {
  templateKey: TTemplateKey;
  recipientRole: EmailRecipientRole;
  recipientUserId?: string | null;
  toEmail: string;
  payload: EmailNotificationPayloadMap[TTemplateKey];
  idempotencyKey: string;
  scheduledFor?: string | null;
  templateVersion?: number;
  replayedFromNotificationId?: string | null;
  replayedByAdminUserId?: string | null;
  replayedAt?: string | null;
};

export type RenderedEmailTemplate<
  TTemplateKey extends EmailTemplateKey = EmailTemplateKey,
> = {
  subject: string;
  reactNode: ReactElement;
  textFallback: string;
  templateKey: TTemplateKey;
};

export type EmailNotificationRecord = {
  id: string;
  template_key: EmailTemplateKey;
  template_version: number;
  recipient_role: EmailRecipientRole;
  recipient_user_id: string | null;
  to_email: string;
  subject: string | null;
  payload: EmailNotificationPayloadMap[EmailTemplateKey];
  idempotency_key: string;
  queue_status: EmailQueueStatus;
  delivery_status: EmailDeliveryStatus;
  status: EmailQueueStatus | null;
  scheduled_for: string;
  processing_started_at: string | null;
  sent_at: string | null;
  last_attempted_at: string | null;
  retry_count: number;
  provider_message_id: string | null;
  provider_name: string;
  provider_last_event_type: string | null;
  provider_last_event_at: string | null;
  last_error: string | null;
  html_snapshot: string | null;
  text_snapshot: string | null;
  replayed_from_notification_id: string | null;
  replayed_by_admin_user_id: string | null;
  replayed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type EmailNotificationEventRecord = {
  id: string;
  notification_id: string | null;
  provider_name: string;
  provider_event_id: string | null;
  provider_message_id: string | null;
  event_type: EmailProviderEventType | string;
  event_at: string;
  recipient_email: string | null;
  payload: Record<string, unknown>;
  created_at: string;
};

export type EmailRecipientSuppressionRecord = {
  id: string;
  email: string;
  reason: string | null;
  source: string;
  provider_name: string;
  suppressed_at: string;
  cleared_at: string | null;
  cleared_by_admin_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type EmailNotificationListItem = {
  id: string;
  template_key: EmailTemplateKey;
  template_version: number;
  recipient_role: EmailRecipientRole;
  recipient_user_id: string | null;
  to_email: string;
  subject: string | null;
  queue_status: EmailQueueStatus;
  delivery_status: EmailDeliveryStatus;
  provider_last_event_type: string | null;
  provider_last_event_at: string | null;
  retry_count: number;
  created_at: string;
  sent_at: string | null;
  last_error: string | null;
  active_suppression: EmailRecipientSuppressionRecord | null;
};

export type EmailNotificationDetail = {
  notification: EmailNotificationRecord;
  events: EmailNotificationEventRecord[];
  replay_history: EmailNotificationRecord[];
  active_suppression: EmailRecipientSuppressionRecord | null;
};

export type QueueEmailNotificationResult = {
  queued: boolean;
  recordId: string | null;
  duplicate: boolean;
};

export type EmailDispatchResult = {
  claimed: number;
  sent: number;
  failed: number;
  skipped: number;
  suppressed: number;
};

export type EmailNotificationFilters = {
  queueStatus?: EmailQueueStatus | 'all' | null;
  deliveryStatus?: EmailDeliveryStatus | 'all' | null;
  templateKey?: EmailTemplateKey | 'all' | null;
  recipientRole?: EmailRecipientRole | 'all' | null;
  recipientEmail?: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
};

export type IngestEmailProviderEventResult = {
  handled: boolean;
  notificationId: string | null;
  deliveryStatus: EmailDeliveryStatus | null;
  suppressed: boolean;
};
