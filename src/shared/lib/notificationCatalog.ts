import type { UserNotificationDraft, UserNotificationRecipientRole } from '@/src/shared/lib/userNotifications';

export type NotificationCatalogEventKey =
  | 'appointment_requested'
  | 'appointment_status_changed'
  | 'appointment_completed'
  | 'appointment_rescheduled'
  | 'appointment_refund_initiated'
  | 'appointment_reminder'
  | 'consultation_note_available'
  | 'patient_prescription_pdf'
  | 'prescription_sent_confirmation'
  | 'follow_up_reminder'
  | 'doctor_review_submitted'
  | 'doctor_review_approved'
  | 'doctor_profile_reminder'
  | 'doctor_review_changes_requested'
  | 'doctor_access_restored'
  | 'doctor_access_terminated'
  | 'doctor_review_required'
  | 'doctor_payout_processed'
  | 'urgent_patient_case_opened'
  | 'appointment_exception_opened'
  | 'patient_cancellation_requested';

export type BuildUserNotificationDraftForEventParams = {
  key: NotificationCatalogEventKey;
  recipientRole: UserNotificationRecipientRole;
  notificationId: string;
  timestamp: string;
  href: string;
  actorName?: string | null;
  counterpartName?: string | null;
  startsAt?: string | null;
  previousStartsAt?: string | null;
  nextStartsAt?: string | null;
  consultationMode?: string | null;
  reminderWindow?: '24h' | '1h' | null;
  status?: 'confirmed' | 'cancelled' | 'no_show' | 'completed' | null;
  summary?: string | null;
  reason?: string | null;
  followUpTitle?: string | null;
  refundAmountText?: string | null;
};

function formatModeLabel(mode: string | null | undefined): string {
  return mode?.trim() ? mode.trim().toLowerCase() : 'consultation';
}

export function formatNotificationCatalogDateTime(value: string | null | undefined): string {
  if (!value) {
    return 'the scheduled consultation';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'the scheduled consultation';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getStatusLabel(status: BuildUserNotificationDraftForEventParams['status']): string {
  switch (status) {
    case 'confirmed':
      return 'confirmed';
    case 'cancelled':
      return 'cancelled';
    case 'no_show':
      return 'marked as missed';
    case 'completed':
      return 'completed';
    default:
      return 'updated';
  }
}

function getReminderWindowLabel(window: BuildUserNotificationDraftForEventParams['reminderWindow']): string {
  return window === '24h' ? 'tomorrow' : 'soon';
}

export function buildUserNotificationDraftForEvent(
  params: BuildUserNotificationDraftForEventParams
): UserNotificationDraft {
  const actorName = params.actorName?.trim() || 'SheHealy';
  const counterpartName = params.counterpartName?.trim() || 'your care team';
  const modeLabel = formatModeLabel(params.consultationMode);
  const startsAtLabel = formatNotificationCatalogDateTime(params.startsAt);
  const previousStartsAtLabel = formatNotificationCatalogDateTime(params.previousStartsAt);
  const nextStartsAtLabel = formatNotificationCatalogDateTime(params.nextStartsAt);

  switch (params.key) {
    case 'appointment_requested':
      return {
        id: params.notificationId,
        kind: 'appointment_requested',
        title:
          params.recipientRole === 'doctor' ? 'New consultation request' : 'Consultation booked',
        message:
          params.recipientRole === 'doctor'
            ? `${counterpartName} booked a ${modeLabel} consultation for ${startsAtLabel}.`
            : `Your ${modeLabel} consultation with ${counterpartName} is booked for ${startsAtLabel}.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'appointment_status_changed':
      return {
        id: params.notificationId,
        kind: 'appointment_status_changed',
        title: 'Consultation updated',
        message:
          params.recipientRole === 'doctor'
            ? `${counterpartName}'s ${modeLabel} consultation was ${getStatusLabel(params.status)}.`
            : `Your ${modeLabel} consultation with ${counterpartName} was ${getStatusLabel(params.status)}.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'appointment_completed':
      return {
        id: params.notificationId,
        kind: 'appointment_completed',
        title: 'Consultation completed',
        message: `Your consultation with ${counterpartName} was completed and added to your care history.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'appointment_rescheduled':
      return {
        id: params.notificationId,
        kind: 'appointment_rescheduled',
        title: 'Consultation rescheduled',
        message: `${counterpartName} moved the ${modeLabel} consultation from ${previousStartsAtLabel} to ${nextStartsAtLabel}.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'appointment_refund_initiated':
      return {
        id: params.notificationId,
        kind: 'appointment_refund_initiated',
        title: 'Refund update',
        message: params.refundAmountText
          ? `A refund of ${params.refundAmountText} is being processed for your cancelled consultation.`
          : 'A refund update is available for your consultation.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'appointment_reminder':
      return {
        id: params.notificationId,
        kind: 'appointment_reminder',
        title: 'Consultation reminder',
        message:
          params.recipientRole === 'doctor'
            ? `${counterpartName}'s ${modeLabel} consultation starts ${getReminderWindowLabel(params.reminderWindow)} at ${startsAtLabel}.`
            : `Your ${modeLabel} consultation with ${counterpartName} starts ${getReminderWindowLabel(params.reminderWindow)} at ${startsAtLabel}.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'consultation_note_available':
      return {
        id: params.notificationId,
        kind: 'consultation_note_available',
        title: 'Consultation notes available',
        message: `${counterpartName} added new notes and follow-up guidance to your consultation.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'patient_prescription_pdf':
      return {
        id: params.notificationId,
        kind: 'patient_prescription_pdf',
        title: 'Prescription shared',
        message: `${counterpartName} shared your prescription and consultation summary.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'prescription_sent_confirmation':
      return {
        id: params.notificationId,
        kind: 'prescription_sent_confirmation',
        title: 'Prescription sent',
        message: `The prescription and consultation summary were sent to ${counterpartName}.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'follow_up_reminder':
      return {
        id: params.notificationId,
        kind: 'follow_up_reminder',
        title: 'Follow-up reminder',
        message: params.followUpTitle?.trim()
          ? `${counterpartName} asked you to complete: ${params.followUpTitle.trim()}.`
          : `${counterpartName} shared a follow-up reminder for your care plan.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'doctor_review_submitted':
      return {
        id: params.notificationId,
        kind: 'doctor_review_submitted',
        title: 'Profile under review',
        message: 'Your doctor profile was submitted successfully and is now waiting for admin review.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'doctor_review_approved':
      return {
        id: params.notificationId,
        kind: 'doctor_review_approved',
        title: 'Profile approved',
        message: 'Your doctor profile is approved and your account is ready to use.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'doctor_profile_reminder':
      return {
        id: params.notificationId,
        kind: 'doctor_profile_reminder',
        title: 'Profile update reminder',
        message: params.reason?.trim()
          ? `The admin team asked you to review these profile details: ${params.reason.trim()}`
          : 'The admin team asked you to review a few profile details before approval.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'doctor_review_changes_requested':
      return {
        id: params.notificationId,
        kind: 'doctor_review_changes_requested',
        title: 'Profile changes requested',
        message: params.reason?.trim()
          ? `The admin team requested updates before approval: ${params.reason.trim()}`
          : 'The admin team requested a few updates before approving your profile.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'doctor_access_restored':
      return {
        id: params.notificationId,
        kind: 'doctor_access_restored',
        title: 'Access restored',
        message: 'Your doctor portal access has been restored.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'doctor_access_terminated':
      return {
        id: params.notificationId,
        kind: 'doctor_access_terminated',
        title: 'Access changed',
        message: params.reason?.trim()
          ? `Your doctor access was changed: ${params.reason.trim()}`
          : 'Your doctor access was changed by the admin team.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'doctor_review_required':
      return {
        id: params.notificationId,
        kind: 'doctor_review_required',
        title: 'Doctor review required',
        message: params.summary?.trim()
          ? `${actorName}: ${params.summary.trim()}`
          : `${actorName} submitted a doctor profile that needs review.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'doctor_payout_processed':
      return {
        id: params.notificationId,
        kind: 'doctor_payout_processed',
        title: 'Payout processed',
        message: 'A doctor payout was processed and the transfer details are now available in your earnings page.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'urgent_patient_case_opened':
      return {
        id: params.notificationId,
        kind: 'urgent_patient_case_opened',
        title: 'Urgent patient case opened',
        message: params.summary?.trim()
          ? `${actorName} was flagged for urgent review: ${params.summary.trim()}`
          : `${actorName} was flagged for urgent admin review.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'appointment_exception_opened':
      return {
        id: params.notificationId,
        kind: 'appointment_exception_opened',
        title: 'Appointment exception opened',
        message: params.summary?.trim()
          ? `${actorName}: ${params.summary.trim()}`
          : 'An appointment now needs admin review.',
        timestamp: params.timestamp,
        href: params.href,
      };
    case 'patient_cancellation_requested':
      return {
        id: params.notificationId,
        kind: 'patient_cancellation_requested',
        title: 'Patient requested cancellation',
        message: `${counterpartName} asked to cancel the ${modeLabel} consultation scheduled for ${startsAtLabel}.`,
        timestamp: params.timestamp,
        href: params.href,
      };
    default: {
      const exhaustiveCheck: never = params.key;
      throw new Error(`Unsupported notification event key: ${exhaustiveCheck}`);
    }
  }
}
