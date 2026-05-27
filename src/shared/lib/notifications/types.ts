import type { ReactElement } from 'react';

export type EmailTemplateKey =
  | 'doctor_review_submitted'
  | 'doctor_review_approved'
  | 'doctor_profile_reminder'
  | 'doctor_review_changes_requested'
  | 'doctor_access_restored'
  | 'doctor_access_terminated'
  | 'doctor_review_required'
  | 'appointment_requested'
  | 'doctor_appointment_requested'
  | 'appointment_status_changed'
  | 'doctor_appointment_status_changed'
  | 'appointment_rescheduled'
  | 'appointment_refund_initiated'
  | 'appointment_reminder'
  | 'consultation_note_available'
  | 'patient_prescription_pdf'
  | 'follow_up_reminder'
  | 'doctor_payout_processed'
  | 'patient_cancellation_requested'
  | 'appointment_cancellation_request_declined'
  | 'urgent_patient_case_opened'
  | 'appointment_exception_opened';

export type EmailRecipientRole = 'doctor' | 'patient' | 'admin';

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
  doctor_review_submitted: {
    doctor_name: string;
    doctor_dashboard_url: string;
  };
  doctor_review_approved: {
    doctor_name: string;
    doctor_dashboard_url: string;
  };
  doctor_profile_reminder: {
    doctor_name: string;
    reminder_message: string;
    doctor_onboarding_url: string;
  };
  doctor_review_changes_requested: {
    doctor_name: string;
    reason: string;
    doctor_onboarding_url: string;
  };
  doctor_access_restored: {
    doctor_name: string;
    doctor_dashboard_url: string;
  };
  doctor_access_terminated: {
    doctor_name: string;
    reason: string;
  };
  doctor_review_required: {
    doctor_name: string;
    doctor_email: string | null;
    admin_doctor_url: string;
  };
  appointment_requested: {
    patient_name: string;
    doctor_name: string;
    starts_at: string;
    consultation_mode: string;
    consultation_url: string;
  };
  doctor_appointment_requested: {
    doctor_name: string;
    patient_name: string;
    starts_at: string;
    consultation_mode: string;
    consultation_url: string;
  };
  appointment_status_changed: {
    patient_name: string;
    doctor_name: string;
    starts_at: string;
    consultation_mode: string;
    status: AppointmentStatusEmailValue;
    consultation_url: string;
  };
  doctor_appointment_status_changed: {
    doctor_name: string;
    patient_name: string;
    starts_at: string;
    consultation_mode: string;
    status: AppointmentStatusEmailValue;
    consultation_url: string;
  };
  appointment_rescheduled: {
    audience: 'patient' | 'doctor';
    recipient_name: string;
    counterpart_name: string;
    previous_starts_at: string;
    next_starts_at: string;
    consultation_mode: string;
    consultation_url: string;
  };
  appointment_refund_initiated: {
    patient_name: string;
    starts_at: string;
    consultation_mode: string;
    refund_amount_subunits: number;
    currency: string;
    refund_status: 'initiated' | 'completed';
    provider_refund_id: string;
    consultation_url: string;
  };
  appointment_reminder: {
    audience: 'patient' | 'doctor';
    recipient_name: string;
    counterpart_name: string;
    starts_at: string;
    consultation_mode: string;
    reminder_window: '24h' | '1h';
    consultation_url: string;
  };
  consultation_note_available: {
    patient_name: string;
    doctor_name: string;
    starts_at: string;
    consultation_url: string;
    follow_up_plan: string | null;
  };
  patient_prescription_pdf: {
    patient_name: string;
    doctor_name: string;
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
    patient_name: string;
    doctor_name: string;
    due_at: string;
    follow_up_title: string;
    follow_up_notes: string | null;
    consultation_url: string;
  };
  doctor_payout_processed: {
    doctor_name: string;
    payout_id: string;
    paid_at: string;
    transfer_reference: string;
    doctor_payout_subunits: number;
    currency: string;
    payment_count: number;
    period_from: string | null;
    period_to: string | null;
    doctor_earnings_url: string;
  };
  patient_cancellation_requested: {
    patient_name: string;
    starts_at: string;
    consultation_mode: string;
    consultation_url: string;
  };
  appointment_cancellation_request_declined: {
    patient_name: string;
    doctor_name: string;
    starts_at: string;
    consultation_mode: string;
    reason: string;
    consultation_url: string;
  };
  urgent_patient_case_opened: {
    patient_name: string;
    admin_patient_url: string;
    summary: string;
  };
  appointment_exception_opened: {
    patient_name: string;
    doctor_name: string;
    admin_appointment_url: string;
    summary: string;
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
