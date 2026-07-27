import { render } from '@react-email/render';
import { type Attachment, Resend } from 'resend';

import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import {
  assertEmailDispatchConfiguration,
  buildAppUrl,
  getAdminAlertEmails,
  getAdminWebhookUrl,
  getAppBaseUrl,
  getEmailProviderName,
  getEmailReplyToAddress,
  getResendWebhookSecret,
  isHealerEmailDeliveryDisabled,
} from '@/src/shared/lib/notifications/config';
import {
  formatHealerDisplayName,
  type HealerSalutation,
} from '@/src/shared/lib/healerName';
import {
  buildPrescriptionPdfBuffer,
  buildPrescriptionPdfFilename,
} from '@/src/shared/lib/notifications/prescriptionPdf';
import {
  getConsultationUrlPathForAppointment,
  type AppointmentVideoMode,
  type AppointmentVideoRole,
  type AppointmentVideoStatus,
} from '@/src/shared/lib/videoConsultations';
import { getUserDirectoryEntry } from '@/src/shared/lib/userDirectory';
import {
  buildUserNotificationDraftForEvent,
  type BuildUserNotificationDraftForEventParams,
} from '@/src/shared/lib/notificationCatalog';
import { renderEmailTemplate } from '@/src/shared/lib/notifications/templates';
import {
  syncUserNotificationDrafts,
} from '@/src/shared/lib/userNotifications';
import type {
  AppointmentStatusEmailValue,
  EmailDeliveryStatus,
  EmailDispatchResult,
  EmailNotificationDetail,
  EmailNotificationEventRecord,
  EmailNotificationFilters,
  EmailNotificationListItem,
  EmailNotificationPayloadMap,
  EmailNotificationRecord,
  EmailProviderEventType,
  EmailQueueStatus,
  EmailRecipientRole,
  EmailRecipientSuppressionRecord,
  EmailTemplateKey,
  IngestEmailProviderEventResult,
  PrescriptionEmailEvent,
  PrescriptionMedicationEmailValue,
  QueueEmailNotificationInput,
  QueueEmailNotificationResult,
} from '@/src/shared/lib/notifications/types';

export type {
  EmailDeliveryStatus,
  EmailDispatchResult,
  EmailNotificationDetail,
  EmailNotificationEventRecord,
  EmailNotificationFilters,
  EmailNotificationListItem,
  EmailNotificationPayloadMap,
  EmailNotificationRecord,
  EmailProviderEventType,
  EmailQueueStatus,
  EmailRecipientRole,
  EmailRecipientSuppressionRecord,
  EmailTemplateKey,
  IngestEmailProviderEventResult,
  QueueEmailNotificationInput,
  QueueEmailNotificationResult,
} from '@/src/shared/lib/notifications/types';

type AuthUserContact = {
  id: string;
  email: string | null;
  full_name: string | null;
};

type ProfileContact = {
  id: string;
  full_name: string | null;
};

type UserDirectoryContact = {
  user_id: string;
  email: string | null;
  full_name: string | null;
};

export type QueueContactInquiryEmailParams = {
  name: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  subject: string;
  remarks: string;
  submittedAt: string;
  toEmail?: string | null;
  idempotencyKey: string;
};

type AppointmentLookup = {
  id: string;
  healie_user_id: string;
  healer_user_id: string;
  starts_at: string;
  mode: string;
  status: string;
};

type FollowUpTaskLookup = {
  id: string;
  healer_user_id: string;
  healie_user_id: string;
  appointment_id: string | null;
  title: string;
  notes: string | null;
  due_at: string;
  status: string;
};

type EmailNotificationRow = EmailNotificationRecord;

type EmailNotificationEventRow = EmailNotificationEventRecord;

type EmailSuppressionRow = EmailRecipientSuppressionRecord;

type ResendWebhookPayload = ReturnType<Resend['webhooks']['verify']>;

const MAX_DISPATCH_BATCH_SIZE = 20;
const RETRY_DELAYS_MINUTES = [5, 15, 60, 360, 1440] as const;
const CURRENT_EMAIL_TEMPLATE_VERSION = 3;

const APPOINTMENT_REMINDER_WINDOWS = [
  { key: '24h' as const, targetMinutesBefore: 24 * 60, toleranceMinutes: 30 },
  { key: '1h' as const, targetMinutesBefore: 60, toleranceMinutes: 10 },
] as const;

const FOLLOW_UP_REMINDER_WINDOWS = [
  { key: '24h' as const, targetMinutesBefore: 24 * 60, toleranceMinutes: 30 },
  { key: '1h' as const, targetMinutesBefore: 60, toleranceMinutes: 10 },
] as const;

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function isDuplicateKeyError(error: { code?: string | null } | null | undefined): boolean {
  return error?.code === '23505';
}

function getRetryDelayMs(retryCount: number): number {
  const delayMinutes =
    RETRY_DELAYS_MINUTES[Math.min(retryCount, RETRY_DELAYS_MINUTES.length - 1)];
  return delayMinutes * 60_000;
}

function getSafeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown email delivery error.';
}

function getEmailAttachments(
  record: EmailNotificationRow
): Attachment[] | undefined {
  switch (record.template_key) {
    case 'healie_prescription_pdf': {
      const payload = record.payload as EmailNotificationPayloadMap['healie_prescription_pdf'];
      return [
        {
          filename: buildPrescriptionPdfFilename(payload),
          content: buildPrescriptionPdfBuffer(payload),
          contentType: 'application/pdf',
        },
      ];
    }
    default:
      return undefined;
  }
}

function logEmailEvent(
  level: 'info' | 'warn' | 'error',
  message: string,
  metadata: Record<string, unknown>
): void {
  const payload = {
    scope: 'email_notifications',
    ...metadata,
  };

  if (level === 'error') {
    console.error(message, payload);
    return;
  }

  if (level === 'warn') {
    console.warn(message, payload);
    return;
  }

  console.info(message, payload);
}

function mapSupportedProviderEventType(
  eventType: string
): EmailProviderEventType | null {
  switch (eventType) {
    case 'email.sent':
    case 'email.delivered':
    case 'email.bounced':
    case 'email.complained':
    case 'email.suppressed':
    case 'email.failed':
      return eventType;
    default:
      return null;
  }
}

function getDeliveryStatusForProviderEvent(
  eventType: EmailProviderEventType
): EmailDeliveryStatus | null {
  switch (eventType) {
    case 'email.sent':
      return 'sent';
    case 'email.delivered':
      return 'delivered';
    case 'email.bounced':
      return 'bounced';
    case 'email.complained':
      return 'complained';
    case 'email.suppressed':
      return 'suppressed';
    case 'email.failed':
      return 'unknown';
    default:
      return null;
  }
}

function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return Number.NaN;
  }

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : Number.NaN;
}

function buildAppointmentConsultationUrl(params: {
  appointmentId: string;
  role: AppointmentVideoRole;
  consultationMode: string;
  appointmentStatus: string;
  startsAt?: string | null;
  endsAt?: string | null;
}): string {
  return buildAppUrl(
    getConsultationUrlPathForAppointment({
      appointment: {
        id: params.appointmentId,
        healie_user_id: '',
        healer_user_id: '',
        mode: params.consultationMode as AppointmentVideoMode,
        status: params.appointmentStatus as AppointmentVideoStatus,
        starts_at: params.startsAt ?? '',
        ends_at: params.endsAt ?? null,
      },
      role: params.role,
    })
  );
}

function isReminderWindowDue(
  startsAt: string,
  targetMinutesBefore: number,
  toleranceMinutes: number
): boolean {
  const startsAtMs = getTimestampMs(startsAt);

  if (!Number.isFinite(startsAtMs)) {
    return false;
  }

  const deltaMinutes = (startsAtMs - Date.now()) / 60_000;

  return (
    deltaMinutes > 0 &&
    deltaMinutes <= targetMinutesBefore + toleranceMinutes &&
    deltaMinutes >= targetMinutesBefore - toleranceMinutes
  );
}

async function getAuthUserContact(userId: string): Promise<AuthUserContact | null> {
  const entry = await getUserDirectoryEntry(userId);
  return entry
    ? {
        id: entry.id,
        email: entry.email,
        full_name: entry.full_name?.trim() || null,
      }
    : null;
}

async function getProfileName(userId: string): Promise<string | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('profiles')
        .select('id, full_name')
        .eq('id', userId)
        .maybeSingle<ProfileContact>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the profile contact.');
  }

  return data?.full_name?.trim() || null;
}

async function getDisplayNameForUser(userId: string, fallback: string): Promise<string> {
  const authUser = await getAuthUserContact(userId);

  if (authUser?.full_name) {
    return authUser.full_name;
  }

  return (await getProfileName(userId)) ?? fallback;
}

async function getHealerSalutation(userId: string): Promise<HealerSalutation | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .select('salutation')
        .eq('user_id', userId)
        .maybeSingle<{ salutation: HealerSalutation | null }>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load healer salutation.');
  }

  return data?.salutation ?? null;
}

async function getHealerDisplayNameForUser(userId: string): Promise<string> {
  const [name, salutation] = await Promise.all([
    getDisplayNameForUser(userId, ''),
    getHealerSalutation(userId),
  ]);

  return formatHealerDisplayName(name, 'SheHealy healer', salutation);
}

async function listAdminAlertUserContacts(): Promise<AuthUserContact[]> {
  const adminEmails = [...new Set(getAdminAlertEmails().map(normalizeEmail).filter(Boolean))];

  if (adminEmails.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('user_directory')
        .select('user_id, email, full_name')
        .in('email', adminEmails)
        .returns<UserDirectoryContact[]>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load admin notification recipients.');
  }

  return (data ?? []).map((entry) => ({
    id: entry.user_id,
    email: entry.email,
    full_name: entry.full_name,
  }));
}

async function persistUserNotificationEvent(
  params: BuildUserNotificationDraftForEventParams & {
    recipientUserId: string | null | undefined;
  }
): Promise<void> {
  if (!params.recipientUserId) {
    return;
  }

  try {
    const draft = buildUserNotificationDraftForEvent(params);
    await syncUserNotificationDrafts({
      recipientUserId: params.recipientUserId,
      recipientRole: params.recipientRole,
      notifications: [draft],
    });
  } catch (error) {
    logEmailEvent('warn', 'Failed to persist in-app notification event.', {
      recipientRole: params.recipientRole,
      recipientUserId: params.recipientUserId,
      notificationId: params.notificationId,
      key: params.key,
      error: getSafeErrorMessage(error),
    });
  }
}

async function persistAdminNotificationEvent(
  params: Omit<BuildUserNotificationDraftForEventParams, 'recipientRole'>,
): Promise<void> {
  const adminRecipients = await listAdminAlertUserContacts();

  await Promise.all(
    adminRecipients.map((recipient) =>
      persistUserNotificationEvent({
        ...params,
        recipientRole: 'admin',
        recipientUserId: recipient.id,
      })
    )
  );
}

/**
 * Sends a real-time notification to the configured admin Slack/Discord webhook URL.
 */
export async function sendAdminWebhookNotification(params: {
  appointmentId: string;
  healieUserId: string;
  healerUserId?: string;
  healerName?: string | null;
  startsAt: string;
  consultationMode: string;
}): Promise<void> {
  try {
    const webhookUrl = getAdminWebhookUrl();
    if (!webhookUrl) {
      logEmailEvent('info', 'Admin webhook notification skipped (ADMIN_WEBHOOK_URL not configured).', {
        appointmentId: params.appointmentId,
      });
      return;
    }

    // Fetch the detailed appointment record
    const { data: appointment, error: appointmentError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .select('*')
          .eq('id', params.appointmentId)
          .maybeSingle())(),
      8000
    );

    if (appointmentError) {
      logEmailEvent('warn', 'Failed to retrieve appointment details for admin webhook.', {
        appointmentId: params.appointmentId,
        error: appointmentError.message,
      });
    }

    // Fetch the healer profile for contact details
    const targetHealerUserId = appointment?.healer_user_id || params.healerUserId;
    const { data: healerProfile } = targetHealerUserId
      ? await withTimeout(
          (async () =>
            supabaseServer
              .from('healer_profiles')
              .select('phone_number, specialization')
              .eq('user_id', targetHealerUserId)
              .maybeSingle())(),
          8000
        )
      : { data: null };

    // Resolve details
    const healie = await getAuthUserContact(params.healieUserId);
    const personalSnapshot = appointment?.personal_snapshot as any;
    
    const healieName = healie?.full_name || personalSnapshot?.full_name || 'Unknown Healie';
    const healieEmail = healie?.email || personalSnapshot?.email || 'No email';
    const healiePhone = personalSnapshot?.phone_number || 'Not provided';

    const healerName = params.healerName?.trim() ||
      (params.healerUserId
        ? await getDisplayNameForUser(params.healerUserId, 'SheHealy healer')
        : 'SheHealy healer');
    const healerPhone = healerProfile?.phone_number || 'Not provided';
    const healerSpecialization = healerProfile?.specialization || 'Not specified';

    // Time conversions (IST and UTC)
    const startsAt = appointment?.starts_at || params.startsAt;
    const dateObj = new Date(startsAt);
    
    const timeIST = dateObj.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const timeUTC = dateObj.toLocaleString('en-US', {
      timeZone: 'UTC',
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    // Formatting fee/charge details
    const chargeType = appointment?.consultation_charge_type || 'free';
    const finalPrice = appointment?.final_price_amount ?? appointment?.price_amount;
    const currency = appointment?.currency || 'INR';

    let paymentText = 'Free Consultation';
    let discountInfo = '';

    if (chargeType === 'paid' || (finalPrice !== null && finalPrice > 0)) {
      paymentText = `₹${finalPrice} ${currency}`;
      if (appointment?.discount_coupon_code) {
        discountInfo = `\n• *Coupon:* ${appointment.discount_coupon_code} (Saved ₹${appointment.discount_amount || 0})`;
      }
    }

    const bookingNotes = appointment?.booking_notes?.trim() || 'None';

    const appBaseUrl = getAppBaseUrl();
    const adminBaseUrl = appBaseUrl.includes('localhost')
      ? 'http://localhost:3000'
      : appBaseUrl.includes('ngrok')
        ? 'https://shehealy.com'
        : appBaseUrl;
    const adminUrl = `${adminBaseUrl}/admin/appointments/${params.appointmentId}`;

    // Build fallback text content
    const textContent = `📅 *New Consultation Booked!*\n\n` +
      `👤 *Patient:* ${healieName} (${healiePhone})\n` +
      `🩺 *Doctor:* ${healerName} (${healerPhone})\n` +
      `⏰ *IST Time:* ${timeIST} (Asia/Kolkata)\n` +
      `🖥️ *Mode:* ${params.consultationMode}\n` +
      `💳 *Fee:* ${paymentText}\n` +
      `🔗 *Admin Link:* <${adminUrl}|View Details>`;

    const payload: any = {
      text: textContent,
      username: 'SheHealy',
      icon_url: `${appBaseUrl}/logo.png`,
    };

    // Format if Slack-specific (using high-fidelity Block Kit)
    if (webhookUrl.includes('hooks.slack.com') || webhookUrl.includes('slack.com')) {
      payload.blocks = [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: "📅 New Consultation Booked!",
            emoji: true
          }
        },
        {
          type: "divider"
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `👤 *Patient (Healie):*\n• *Name:* ${healieName}\n• *Email:* ${healieEmail}\n• *Phone:* ${healiePhone}`
            },
            {
              type: "mrkdwn",
              text: `🩺 *Doctor (Healer):*\n• *Name:* ${healerName}\n• *Specialization:* ${healerSpecialization}\n• *Phone:* ${healerPhone}`
            }
          ]
        },
        {
          type: "divider"
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `⏰ *Scheduled Time:*\n• *IST:* ${timeIST} (IST)\n• *UTC:* ${timeUTC} (UTC)`
            },
            {
              type: "mrkdwn",
              text: `🖥️ *Consultation details:*\n• *Mode:* ${params.consultationMode}\n• *Status:* ${appointment?.status || 'requested'}\n• *Fee:* ${paymentText}${discountInfo}`
            }
          ]
        },
        {
          type: "divider"
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `:memo: *Patient Booking Notes:*\n\`\`\`${bookingNotes}\`\`\``
          }
        },
        {
          type: "divider"
        },
        {
          type: "actions",
          elements: [
            {
              type: "button",
              text: {
                type: "plain_text",
                text: "View Details in Admin Panel",
                emoji: true
              },
              url: adminUrl,
              style: "primary"
            }
          ]
        }
      ];
    } else if (webhookUrl.includes('discord.com')) {
      payload.content = "📅 **New Consultation Booked!**";
      payload.embeds = [
        {
          title: "Appointment Details",
          url: adminUrl,
          color: 0x9333ea,
          fields: [
            { name: "👤 Patient (Healie)", value: `• **Name:** ${healieName}\n• **Email:** ${healieEmail}\n• **Phone:** ${healiePhone}`, inline: true },
            { name: "🩺 Doctor (Healer)", value: `• **Name:** ${healerName}\n• **Specialization:** ${healerSpecialization}\n• **Phone:** ${healerPhone}`, inline: true },
            { name: "⏰ Scheduled Time", value: `• **IST:** ${timeIST}\n• **UTC:** ${timeUTC}`, inline: false },
            { name: "🖥️ Consultation Details", value: `• **Mode:** ${params.consultationMode}\n• **Status:** ${appointment?.status || 'requested'}\n• **Fee:** ${paymentText}${discountInfo}`, inline: false },
            { name: "📝 Patient Booking Notes", value: bookingNotes, inline: false }
          ],
          timestamp: new Date().toISOString()
        }
      ];
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const responseText = await response.text();
      logEmailEvent('warn', 'Failed to dispatch webhook notification to admin.', {
        status: response.status,
        statusText: response.statusText,
        responseText,
      });
    } else {
      logEmailEvent('info', 'Admin webhook notification dispatched successfully.', {
        appointmentId: params.appointmentId,
      });
    }
  } catch (error) {
    logEmailEvent('warn', 'Error while executing admin webhook notification.', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function getAppointmentLookup(appointmentId: string): Promise<AppointmentLookup | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, healie_user_id, healer_user_id:healer_user_id, starts_at, mode, status')
        .eq('id', appointmentId)
        .maybeSingle<AppointmentLookup>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the appointment lookup.');
  }

  return data ?? null;
}

async function listUpcomingAppointmentsForReminderScan(): Promise<AppointmentLookup[]> {
  const upperBound = new Date(Date.now() + 25 * 60 * 60_000).toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, healie_user_id, healer_user_id:healer_user_id, starts_at, mode, status')
        .in('status', ['requested', 'confirmed'])
        .gte('starts_at', new Date().toISOString())
        .lte('starts_at', upperBound)
        .order('starts_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load upcoming appointments for reminders.');
  }

  return (data ?? []) as AppointmentLookup[];
}

async function listUpcomingFollowUpTasksForReminderScan(): Promise<FollowUpTaskLookup[]> {
  const upperBound = new Date(Date.now() + 25 * 60 * 60_000).toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_follow_up_tasks')
        .select(
          'id, healer_user_id:healer_user_id, healie_user_id, appointment_id, title, notes, due_at, status'
        )
        .eq('status', 'open')
        .gte('due_at', new Date().toISOString())
        .lte('due_at', upperBound)
        .order('due_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load follow-up reminders.');
  }

  return (data ?? []) as FollowUpTaskLookup[];
}

async function getEmailNotificationById(
  notificationId: string
): Promise<EmailNotificationRow | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .select(
          'id, template_key, template_version, recipient_role, recipient_user_id, to_email, subject, payload, idempotency_key, queue_status, delivery_status, status, scheduled_for, processing_started_at, sent_at, last_attempted_at, retry_count, provider_message_id, provider_name, provider_last_event_type, provider_last_event_at, last_error, html_snapshot, text_snapshot, replayed_from_notification_id, replayed_by_admin_user_id, replayed_at, created_at, updated_at'
        )
        .eq('id', notificationId)
        .maybeSingle<EmailNotificationRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the email notification.');
  }

  return data ?? null;
}

async function getEmailNotificationByProviderMessageId(
  providerMessageId: string
): Promise<EmailNotificationRow | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .select(
          'id, template_key, template_version, recipient_role, recipient_user_id, to_email, subject, payload, idempotency_key, queue_status, delivery_status, status, scheduled_for, processing_started_at, sent_at, last_attempted_at, retry_count, provider_message_id, provider_name, provider_last_event_type, provider_last_event_at, last_error, html_snapshot, text_snapshot, replayed_from_notification_id, replayed_by_admin_user_id, replayed_at, created_at, updated_at'
        )
        .eq('provider_message_id', providerMessageId)
        .maybeSingle<EmailNotificationRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to match the email notification.');
  }

  return data ?? null;
}

async function listEmailNotificationChildren(
  parentIds: string[]
): Promise<EmailNotificationRow[]> {
  if (parentIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .select(
          'id, template_key, template_version, recipient_role, recipient_user_id, to_email, subject, payload, idempotency_key, queue_status, delivery_status, status, scheduled_for, processing_started_at, sent_at, last_attempted_at, retry_count, provider_message_id, provider_name, provider_last_event_type, provider_last_event_at, last_error, html_snapshot, text_snapshot, replayed_from_notification_id, replayed_by_admin_user_id, replayed_at, created_at, updated_at'
        )
        .in('replayed_from_notification_id', parentIds)
        .order('created_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load replay history.');
  }

  return (data ?? []) as EmailNotificationRow[];
}

async function listReplayFamily(
  notification: EmailNotificationRow
): Promise<EmailNotificationRow[]> {
  const family = new Map<string, EmailNotificationRow>();
  let current: EmailNotificationRow | null = notification;

  while (current) {
    family.set(current.id, current);

    if (!current.replayed_from_notification_id) {
      break;
    }

    current = await getEmailNotificationById(current.replayed_from_notification_id);
  }

  const queue = [...family.values()].map((entry) => entry.id);

  while (queue.length > 0) {
    const batch = [...queue];
    queue.length = 0;
    const children = await listEmailNotificationChildren(batch);

    for (const child of children) {
      if (family.has(child.id)) {
        continue;
      }

      family.set(child.id, child);
      queue.push(child.id);
    }
  }

  return [...family.values()].sort(
    (left, right) =>
      new Date(left.created_at).getTime() - new Date(right.created_at).getTime()
  );
}

async function listEmailNotificationEventsByNotificationId(
  notificationId: string
): Promise<EmailNotificationEventRow[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notification_events')
        .select(
          'id, notification_id, provider_name, provider_event_id, provider_message_id, event_type, event_at, recipient_email, payload, created_at'
        )
        .eq('notification_id', notificationId)
        .order('event_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load notification events.');
  }

  return (data ?? []) as EmailNotificationEventRow[];
}

async function listActiveSuppressionsByEmails(
  emails: string[]
): Promise<Map<string, EmailSuppressionRow>> {
  const normalizedEmails = [...new Set(emails.map(normalizeEmail).filter(Boolean))];

  if (normalizedEmails.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_recipient_suppressions')
        .select(
          'id, email, reason, source, provider_name, suppressed_at, cleared_at, cleared_by_admin_user_id, created_at, updated_at'
        )
        .in('email', normalizedEmails)
        .is('cleared_at', null)
        .order('suppressed_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load recipient suppressions.');
  }

  return new Map(
    ((data ?? []) as EmailSuppressionRow[]).map((entry) => [
      normalizeEmail(entry.email),
      {
        ...entry,
        email: normalizeEmail(entry.email),
      },
    ])
  );
}

async function getActiveSuppressionByEmail(
  email: string
): Promise<EmailSuppressionRow | null> {
  const suppressions = await listActiveSuppressionsByEmails([email]);
  return suppressions.get(normalizeEmail(email)) ?? null;
}

async function createOrUpdateSuppression(params: {
  email: string;
  reason: string | null;
  source: string;
  providerName: string;
  suppressedAt: string;
}): Promise<void> {
  const normalizedEmail = normalizeEmail(params.email);
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('email_recipient_suppressions').upsert(
        {
          email: normalizedEmail,
          reason: params.reason,
          source: params.source,
          provider_name: params.providerName,
          suppressed_at: params.suppressedAt,
          cleared_at: null,
          cleared_by_admin_user_id: null,
        },
        {
          onConflict: 'email',
        }
      ))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update recipient suppression.');
  }
}

async function recordNotificationEvent(params: {
  notificationId?: string | null;
  providerName: string;
  providerEventId?: string | null;
  providerMessageId?: string | null;
  eventType: string;
  eventAt: string;
  recipientEmail?: string | null;
  payload: Record<string, unknown>;
}): Promise<boolean> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('email_notification_events').insert({
        notification_id: params.notificationId ?? null,
        provider_name: params.providerName,
        provider_event_id: params.providerEventId ?? null,
        provider_message_id: params.providerMessageId ?? null,
        event_type: params.eventType,
        event_at: params.eventAt,
        recipient_email: params.recipientEmail ? normalizeEmail(params.recipientEmail) : null,
        payload: params.payload,
      }))(),
    8000
  );

  if (error) {
    if (isDuplicateKeyError(error)) {
      return false;
    }

    throw new Error(error.message || 'Failed to record the notification event.');
  }

  return true;
}

async function updateEmailNotificationState(
  notificationId: string,
  values: Partial<EmailNotificationRow> & {
    queue_status?: EmailQueueStatus;
    delivery_status?: EmailDeliveryStatus;
    provider_last_event_type?: string | null;
    provider_last_event_at?: string | null;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {};

  if (values.queue_status !== undefined) {
    payload.queue_status = values.queue_status;
    payload.status = values.queue_status;
  }

  if (values.delivery_status !== undefined) {
    payload.delivery_status = values.delivery_status;
  }

  if (values.processing_started_at !== undefined) {
    payload.processing_started_at = values.processing_started_at;
  }

  if (values.sent_at !== undefined) {
    payload.sent_at = values.sent_at;
  }

  if (values.last_attempted_at !== undefined) {
    payload.last_attempted_at = values.last_attempted_at;
  }

  if (values.retry_count !== undefined) {
    payload.retry_count = values.retry_count;
  }

  if (values.scheduled_for !== undefined) {
    payload.scheduled_for = values.scheduled_for;
  }

  if (values.provider_message_id !== undefined) {
    payload.provider_message_id = values.provider_message_id;
  }

  if (values.provider_last_event_type !== undefined) {
    payload.provider_last_event_type = values.provider_last_event_type;
  }

  if (values.provider_last_event_at !== undefined) {
    payload.provider_last_event_at = values.provider_last_event_at;
  }

  if (values.last_error !== undefined) {
    payload.last_error = values.last_error;
  }

  if (values.html_snapshot !== undefined) {
    payload.html_snapshot = values.html_snapshot;
  }

  if (values.text_snapshot !== undefined) {
    payload.text_snapshot = values.text_snapshot;
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .update(payload)
        .eq('id', notificationId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update the email notification.');
  }
}

function mapRowToListItem(
  row: EmailNotificationRow,
  activeSuppression: EmailSuppressionRow | null
): EmailNotificationListItem {
  return {
    id: row.id,
    template_key: row.template_key,
    template_version: row.template_version,
    recipient_role: row.recipient_role,
    recipient_user_id: row.recipient_user_id,
    to_email: row.to_email,
    subject: row.subject,
    queue_status: row.queue_status,
    delivery_status: row.delivery_status,
    provider_last_event_type: row.provider_last_event_type,
    provider_last_event_at: row.provider_last_event_at,
    retry_count: row.retry_count,
    created_at: row.created_at,
    sent_at: row.sent_at,
    last_error: row.last_error,
    active_suppression: activeSuppression,
  };
}

export async function queueEmailNotification<TTemplateKey extends EmailTemplateKey>(
  input: QueueEmailNotificationInput<TTemplateKey>
): Promise<QueueEmailNotificationResult> {
  if (input.recipientRole === 'healer' && isHealerEmailDeliveryDisabled()) {
    logEmailEvent('warn', 'Skipped email notification because delivery disabled for healer accounts.', {
      idempotencyKey: input.idempotencyKey,
      templateKey: input.templateKey,
      toEmail: input.toEmail,
    });

    return {
      queued: false,
      recordId: null,
      duplicate: false,
    };
  }

  const rendered = renderEmailTemplate(input.templateKey, input.payload);
  const payload = {
    template_key: input.templateKey,
    template_version: input.templateVersion ?? CURRENT_EMAIL_TEMPLATE_VERSION,
    recipient_role: input.recipientRole,
    recipient_user_id: input.recipientUserId ?? null,
    to_email: normalizeEmail(input.toEmail),
    subject: rendered.subject,
    payload: input.payload,
    idempotency_key: input.idempotencyKey,
    queue_status: 'pending' as EmailQueueStatus,
    delivery_status: 'queued' as EmailDeliveryStatus,
    status: 'pending' as EmailQueueStatus,
    scheduled_for: input.scheduledFor ?? new Date().toISOString(),
    provider_name: getEmailProviderName(),
    replayed_from_notification_id: input.replayedFromNotificationId ?? null,
    replayed_by_admin_user_id: input.replayedByAdminUserId ?? null,
    replayed_at: input.replayedAt ?? null,
  };

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .insert(payload)
        .select('id')
        .single<{ id: string }>())(),
    8000
  );

  if (error) {
    if (isDuplicateKeyError(error)) {
      logEmailEvent('info', 'Skipped duplicate email notification.', {
        idempotencyKey: input.idempotencyKey,
        templateKey: input.templateKey,
        toEmail: input.toEmail,
      });

      return {
        queued: false,
        recordId: null,
        duplicate: true,
      };
    }

    throw new Error(error.message || 'Failed to queue the email notification.');
  }

  if (input.replayedFromNotificationId) {
    await recordNotificationEvent({
      notificationId: data.id,
      providerName: getEmailProviderName(),
      eventType: 'internal.replayed',
      eventAt: input.replayedAt ?? new Date().toISOString(),
      recipientEmail: input.toEmail,
      payload: {
        replayed_from_notification_id: input.replayedFromNotificationId,
        replayed_by_admin_user_id: input.replayedByAdminUserId ?? null,
      },
    });
  }

  logEmailEvent('info', 'Queued email notification.', {
    recordId: data.id,
    idempotencyKey: input.idempotencyKey,
    templateKey: input.templateKey,
    toEmail: input.toEmail,
  });

  return {
    queued: true,
    recordId: data.id,
    duplicate: false,
  };
}

export async function queueContactInquiryEmail(
  params: QueueContactInquiryEmailParams
): Promise<QueueEmailNotificationResult> {
  return queueEmailNotification({
    templateKey: 'contact_inquiry_submitted',
    recipientRole: 'admin',
    recipientUserId: null,
    toEmail: params.toEmail?.trim() || 'info@shehealy.com',
    payload: {
      name: params.name,
      email: params.email,
      country_code: params.countryCode,
      phone_number: params.phoneNumber,
      subject: params.subject,
      remarks: params.remarks,
      submitted_at: params.submittedAt,
    },
    idempotencyKey: params.idempotencyKey,
  });
}

async function listPendingEmailNotifications(
  batchSize: number
): Promise<EmailNotificationRow[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .select(
          'id, template_key, template_version, recipient_role, recipient_user_id, to_email, subject, payload, idempotency_key, queue_status, delivery_status, status, scheduled_for, processing_started_at, sent_at, last_attempted_at, retry_count, provider_message_id, provider_name, provider_last_event_type, provider_last_event_at, last_error, html_snapshot, text_snapshot, replayed_from_notification_id, replayed_by_admin_user_id, replayed_at, created_at, updated_at'
        )
        .eq('queue_status', 'pending')
        .lte('scheduled_for', new Date().toISOString())
        .order('scheduled_for', { ascending: true })
        .order('created_at', { ascending: true })
        .limit(batchSize))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to list pending email notifications.');
  }

  return (data ?? []) as EmailNotificationRow[];
}

async function claimEmailNotification(
  record: EmailNotificationRow
): Promise<EmailNotificationRow | null> {
  const now = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .update({
          queue_status: 'processing',
          status: 'processing',
          processing_started_at: now,
          last_attempted_at: now,
        })
        .eq('id', record.id)
        .eq('queue_status', 'pending')
        .select(
          'id, template_key, template_version, recipient_role, recipient_user_id, to_email, subject, payload, idempotency_key, queue_status, delivery_status, status, scheduled_for, processing_started_at, sent_at, last_attempted_at, retry_count, provider_message_id, provider_name, provider_last_event_type, provider_last_event_at, last_error, html_snapshot, text_snapshot, replayed_from_notification_id, replayed_by_admin_user_id, replayed_at, created_at, updated_at'
        )
        .maybeSingle<EmailNotificationRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to claim the email notification.');
  }

  return data ?? null;
}

async function markEmailNotificationSent(params: {
  record: EmailNotificationRow;
  providerMessageId: string | null;
  htmlSnapshot: string;
  textSnapshot: string;
}): Promise<void> {
  const now = new Date().toISOString();
  await updateEmailNotificationState(params.record.id, {
    queue_status: 'sent',
    delivery_status: 'sent',
    sent_at: now,
    provider_message_id: params.providerMessageId,
    provider_last_event_type: 'email.sent',
    provider_last_event_at: now,
    html_snapshot: params.htmlSnapshot,
    text_snapshot: params.textSnapshot,
    last_error: null,
    processing_started_at: null,
  });

  await recordNotificationEvent({
    notificationId: params.record.id,
    providerName: params.record.provider_name,
    providerMessageId: params.providerMessageId,
    eventType: 'internal.sent',
    eventAt: now,
    recipientEmail: params.record.to_email,
    payload: {
      subject: params.record.subject,
      template_key: params.record.template_key,
    },
  });
}

async function markEmailNotificationSuppressed(
  record: EmailNotificationRow,
  reason: string
): Promise<void> {
  const now = new Date().toISOString();
  await updateEmailNotificationState(record.id, {
    queue_status: 'cancelled',
    delivery_status: 'suppressed',
    provider_last_event_type: 'internal.suppressed',
    provider_last_event_at: now,
    last_error: reason,
    processing_started_at: null,
  });

  await recordNotificationEvent({
    notificationId: record.id,
    providerName: record.provider_name,
    eventType: 'internal.suppressed',
    eventAt: now,
    recipientEmail: record.to_email,
    payload: {
      reason,
    },
  });
}

async function markEmailNotificationFailed(
  record: EmailNotificationRow,
  errorMessage: string
): Promise<void> {
  const nextRetryCount = record.retry_count + 1;
  const shouldRetry = nextRetryCount < RETRY_DELAYS_MINUTES.length;
  const now = new Date().toISOString();
  const scheduledFor = shouldRetry
    ? new Date(Date.now() + getRetryDelayMs(record.retry_count)).toISOString()
    : record.scheduled_for;

  await updateEmailNotificationState(record.id, {
    queue_status: shouldRetry ? 'pending' : 'failed',
    delivery_status: shouldRetry ? record.delivery_status : 'unknown',
    retry_count: nextRetryCount,
    scheduled_for: scheduledFor,
    last_error: errorMessage,
    processing_started_at: null,
    last_attempted_at: now,
  } as Partial<EmailNotificationRow>);
}

async function listEmailNotificationsByIds(
  notificationIds: string[]
): Promise<EmailNotificationRow[]> {
  const uniqueNotificationIds = [...new Set(notificationIds)].filter(Boolean);

  if (uniqueNotificationIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .select(
          'id, template_key, template_version, recipient_role, recipient_user_id, to_email, subject, payload, idempotency_key, queue_status, delivery_status, status, scheduled_for, processing_started_at, sent_at, last_attempted_at, retry_count, provider_message_id, provider_name, provider_last_event_type, provider_last_event_at, last_error, html_snapshot, text_snapshot, replayed_from_notification_id, replayed_by_admin_user_id, replayed_at, created_at, updated_at'
        )
        .in('id', uniqueNotificationIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load email notifications.');
  }

  const rows = (data ?? []) as EmailNotificationRow[];
  const rowsById = new Map(rows.map((row) => [row.id, row]));

  return uniqueNotificationIds
    .map((notificationId) => rowsById.get(notificationId))
    .filter((row): row is EmailNotificationRow => Boolean(row));
}

async function dispatchEmailNotificationRows(
  records: EmailNotificationRow[]
): Promise<EmailDispatchResult> {
  const now = Date.now();
  const pending = records.filter((record) => {
    if (record.queue_status !== 'pending') {
      return false;
    }

    const scheduledFor = Date.parse(record.scheduled_for);
    return Number.isFinite(scheduledFor) && scheduledFor <= now;
  });
  const result: EmailDispatchResult = {
    claimed: 0,
    sent: 0,
    failed: 0,
    skipped: records.length - pending.length,
    suppressed: 0,
  };

  if (pending.length === 0) {
    return result;
  }

  const { resendApiKey, fromAddress } = assertEmailDispatchConfiguration();
  const resend = new Resend(resendApiKey);
  const replyTo = getEmailReplyToAddress();
  const suppressions = await listActiveSuppressionsByEmails(
    pending.map((entry) => entry.to_email)
  );

  for (const pendingRecord of pending) {
    const claimedRecord = await claimEmailNotification(pendingRecord);

    if (!claimedRecord) {
      result.skipped += 1;
      continue;
    }

    const activeSuppression =
      suppressions.get(normalizeEmail(claimedRecord.to_email)) ?? null;

    if (activeSuppression) {
      await markEmailNotificationSuppressed(
        claimedRecord,
        activeSuppression.reason || 'Recipient is actively suppressed.'
      );
      result.suppressed += 1;

      logEmailEvent('warn', 'Skipped suppressed email notification.', {
        recordId: claimedRecord.id,
        toEmail: claimedRecord.to_email,
      });
      continue;
    }

    result.claimed += 1;

    try {
      const rendered = renderEmailTemplate(
        claimedRecord.template_key,
        claimedRecord.payload as EmailNotificationPayloadMap[EmailTemplateKey]
      );
      const html = await render(rendered.reactNode);
      const attachments = getEmailAttachments(claimedRecord);
      const sendResult = await resend.emails.send({
        from: fromAddress,
        to: claimedRecord.to_email,
        subject: rendered.subject,
        html,
        text: rendered.textFallback,
        ...(attachments ? { attachments } : {}),
        ...(replyTo ? { replyTo } : {}),
      });

      if (sendResult.error) {
        throw new Error(sendResult.error.message || 'Resend failed to send the email.');
      }

      await markEmailNotificationSent({
        record: claimedRecord,
        providerMessageId: sendResult.data?.id ?? null,
        htmlSnapshot: html,
        textSnapshot: rendered.textFallback,
      });
      result.sent += 1;

      logEmailEvent('info', 'Sent email notification.', {
        recordId: claimedRecord.id,
        templateKey: claimedRecord.template_key,
        toEmail: claimedRecord.to_email,
        providerMessageId: sendResult.data?.id ?? null,
      });
    } catch (error) {
      const errorMessage = getSafeErrorMessage(error);
      await markEmailNotificationFailed(claimedRecord, errorMessage);
      result.failed += 1;

      logEmailEvent('error', 'Failed to send email notification.', {
        recordId: claimedRecord.id,
        templateKey: claimedRecord.template_key,
        toEmail: claimedRecord.to_email,
        error: errorMessage,
      });
    }
  }

  return result;
}

export async function dispatchEmailNotificationsByIds(
  notificationIds: string[]
): Promise<EmailDispatchResult> {
  const records = await listEmailNotificationsByIds(notificationIds);

  return dispatchEmailNotificationRows(records);
}

export async function dispatchPendingEmailNotifications(params?: {
  batchSize?: number;
}): Promise<EmailDispatchResult> {
  const batchSize = Math.min(
    Math.max(params?.batchSize ?? MAX_DISPATCH_BATCH_SIZE, 1),
    MAX_DISPATCH_BATCH_SIZE
  );
  await primeOperationalReminderNotifications();
  const pending = await listPendingEmailNotifications(batchSize);
  return dispatchEmailNotificationRows(pending);
}

export async function listEmailNotificationsForAdmin(
  filters?: EmailNotificationFilters
): Promise<EmailNotificationListItem[]> {
  let query = supabaseServer
    .from('email_notifications')
    .select(
      'id, template_key, template_version, recipient_role, recipient_user_id, to_email, subject, payload, idempotency_key, queue_status, delivery_status, status, scheduled_for, processing_started_at, sent_at, last_attempted_at, retry_count, provider_message_id, provider_name, provider_last_event_type, provider_last_event_at, last_error, html_snapshot, text_snapshot, replayed_from_notification_id, replayed_by_admin_user_id, replayed_at, created_at, updated_at'
    )
    .order('created_at', { ascending: false });

  if (filters?.queueStatus && filters.queueStatus !== 'all') {
    query = query.eq('queue_status', filters.queueStatus);
  }

  if (filters?.deliveryStatus && filters.deliveryStatus !== 'all') {
    query = query.eq('delivery_status', filters.deliveryStatus);
  }

  if (filters?.templateKey && filters.templateKey !== 'all') {
    query = query.eq('template_key', filters.templateKey);
  }

  if (filters?.recipientRole && filters.recipientRole !== 'all') {
    query = query.eq('recipient_role', filters.recipientRole);
  }

  if (filters?.recipientEmail?.trim()) {
    query = query.ilike('to_email', `%${normalizeEmail(filters.recipientEmail)}%`);
  }

  if (filters?.dateFrom) {
    query = query.gte('created_at', `${filters.dateFrom}T00:00:00.000Z`);
  }

  if (filters?.dateTo) {
    query = query.lte('created_at', `${filters.dateTo}T23:59:59.999Z`);
  }

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to load email notifications.');
  }

  const rows = (data ?? []) as EmailNotificationRow[];
  const suppressions = await listActiveSuppressionsByEmails(rows.map((entry) => entry.to_email));

  return rows.map((row) =>
    mapRowToListItem(row, suppressions.get(normalizeEmail(row.to_email)) ?? null)
  );
}

export async function getEmailNotificationDetailForAdmin(
  notificationId: string
): Promise<EmailNotificationDetail> {
  const notification = await getEmailNotificationById(notificationId);

  if (!notification) {
    throw new Error('notification_id was not found.');
  }

  const [events, replayHistory, activeSuppression] = await Promise.all([
    listEmailNotificationEventsByNotificationId(notificationId),
    listReplayFamily(notification),
    getActiveSuppressionByEmail(notification.to_email),
  ]);

  return {
    notification,
    events,
    replay_history: replayHistory,
    active_suppression: activeSuppression,
  };
}

export async function listEmailRecipientSuppressionsForAdmin(): Promise<
  EmailRecipientSuppressionRecord[]
> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_recipient_suppressions')
        .select(
          'id, email, reason, source, provider_name, suppressed_at, cleared_at, cleared_by_admin_user_id, created_at, updated_at'
        )
        .order('suppressed_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load email suppressions.');
  }

  return ((data ?? []) as EmailSuppressionRow[]).map((entry) => ({
    ...entry,
    email: normalizeEmail(entry.email),
  }));
}

export async function clearEmailRecipientSuppressionForAdmin(params: {
  adminUserId: string;
  email: string;
}): Promise<EmailRecipientSuppressionRecord> {
  const normalizedEmail = normalizeEmail(params.email);
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_recipient_suppressions')
        .update({
          cleared_at: new Date().toISOString(),
          cleared_by_admin_user_id: params.adminUserId,
        })
        .eq('email', normalizedEmail)
        .is('cleared_at', null)
        .select(
          'id, email, reason, source, provider_name, suppressed_at, cleared_at, cleared_by_admin_user_id, created_at, updated_at'
        )
        .single<EmailSuppressionRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to clear the email suppression.');
  }

  logEmailEvent('info', 'Cleared email suppression.', {
    email: normalizedEmail,
    adminUserId: params.adminUserId,
  });

  return {
    ...data,
    email: normalizedEmail,
  };
}

export async function replayEmailNotificationForAdmin(params: {
  adminUserId: string;
  notificationId: string;
}): Promise<QueueEmailNotificationResult> {
  const notification = await getEmailNotificationById(params.notificationId);

  if (!notification) {
    throw new Error('notification_id was not found.');
  }

  const activeSuppression = await getActiveSuppressionByEmail(notification.to_email);

  if (activeSuppression) {
    throw new Error(
      'This recipient is actively suppressed. Clear the suppression before replaying the email.'
    );
  }

  return queueEmailNotification({
    templateKey: notification.template_key,
    recipientRole: notification.recipient_role,
    recipientUserId: notification.recipient_user_id,
    toEmail: notification.to_email,
    payload: notification.payload as EmailNotificationPayloadMap[EmailTemplateKey],
    idempotencyKey: `replay:${notification.id}:${Date.now()}:${params.adminUserId}`,
    templateVersion: notification.template_version,
    replayedFromNotificationId: notification.id,
    replayedByAdminUserId: params.adminUserId,
    replayedAt: new Date().toISOString(),
  });
}

export async function ingestResendWebhook(params: {
  rawPayload: string;
  headers: {
    id: string;
    timestamp: string;
    signature: string;
  };
}): Promise<IngestEmailProviderEventResult> {
  const webhookSecret = getResendWebhookSecret();

  if (!webhookSecret) {
    throw new Error('Missing env var: RESEND_WEBHOOK_SECRET');
  }

  const resend = new Resend();
  const event = resend.webhooks.verify({
    payload: params.rawPayload,
    headers: params.headers,
    webhookSecret,
  }) as ResendWebhookPayload;

  const supportedType = mapSupportedProviderEventType(event.type);

  if (!supportedType || !('data' in event) || !('email_id' in event.data)) {
    return {
      handled: false,
      notificationId: null,
      deliveryStatus: null,
      suppressed: false,
    };
  }

  const notification = await getEmailNotificationByProviderMessageId(event.data.email_id);
  const recipientEmail = Array.isArray(event.data.to) ? event.data.to[0] ?? null : null;
  const recorded = await recordNotificationEvent({
    notificationId: notification?.id ?? null,
    providerName: getEmailProviderName(),
    providerEventId: params.headers.id,
    providerMessageId: event.data.email_id,
    eventType: supportedType,
    eventAt: event.created_at,
    recipientEmail,
    payload: event as unknown as Record<string, unknown>,
  });

  if (!recorded) {
    return {
      handled: true,
      notificationId: notification?.id ?? null,
      deliveryStatus: notification?.delivery_status ?? null,
      suppressed: false,
    };
  }

  const deliveryStatus = getDeliveryStatusForProviderEvent(supportedType);
  const shouldSuppress =
    supportedType === 'email.bounced' ||
    supportedType === 'email.complained' ||
    supportedType === 'email.suppressed';

  if (shouldSuppress && recipientEmail) {
    const reason =
      supportedType === 'email.bounced' && 'bounce' in event.data
        ? `${event.data.bounce.type}: ${event.data.bounce.message}`
        : supportedType === 'email.suppressed' && 'suppressed' in event.data
          ? event.data.suppressed.message
          : supportedType === 'email.complained'
            ? 'Recipient reported the email as spam or abuse.'
            : null;

    await createOrUpdateSuppression({
      email: recipientEmail,
      reason,
      source: supportedType,
      providerName: getEmailProviderName(),
      suppressedAt: event.created_at,
    });
  }

  if (notification && deliveryStatus) {
    await updateEmailNotificationState(notification.id, {
      delivery_status: deliveryStatus,
      provider_last_event_type: supportedType,
      provider_last_event_at: event.created_at,
    });
  }

  logEmailEvent('info', 'Processed Resend webhook.', {
    providerEventType: supportedType,
    providerMessageId: event.data.email_id,
    notificationId: notification?.id ?? null,
  });

  return {
    handled: true,
    notificationId: notification?.id ?? null,
    deliveryStatus,
    suppressed: shouldSuppress,
  };
}

export async function queueHealerReviewSubmittedNotifications(params: {
  healerUserId?: string;
  healerName?: string;
}): Promise<void> {
  const healerUserId = params.healerUserId;
  const healerName = params.healerName;

  if (!healerUserId || !healerName) {
    throw new Error('healerUserId and healerName are required.');
  }

  const healer = await getAuthUserContact(healerUserId);

  await persistUserNotificationEvent({
    key: 'healer_review_submitted',
    recipientRole: 'healer',
    recipientUserId: healerUserId,
    notificationId: `healer_review_submitted:${healerUserId}:pending_submission`,
    timestamp: new Date().toISOString(),
    href: '/healer',
  });

  await persistAdminNotificationEvent({
    key: 'healer_review_required',
    notificationId: `healer_review_required:${healerUserId}:pending_submission`,
    timestamp: new Date().toISOString(),
    href: `/admin/healers/${healerUserId}`,
    actorName: healerName,
    summary: 'New profile submitted for review.',
  });

  const adminEmails = getAdminAlertEmails();

  if (healer?.email) {
    await queueEmailNotification({
      templateKey: 'healer_review_submitted',
      recipientRole: 'healer',
      recipientUserId: healerUserId,
      toEmail: healer.email,
      payload: {
        healer_name: healerName,
        healer_dashboard_url: buildAppUrl('/healer'),
      },
      idempotencyKey: `healer_review_submitted:${healerUserId}:pending_submission`,
    });
  }

  for (const adminEmail of adminEmails) {
    await queueEmailNotification({
      templateKey: 'healer_review_required',
      recipientRole: 'admin',
      toEmail: adminEmail,
      payload: {
        healer_name: healerName,
        healer_email: healer?.email ?? null,
        admin_healer_url: buildAppUrl(`/admin/healers/${healerUserId}`),
      },
      idempotencyKey: `healer_review_required:${healerUserId}:${adminEmail}:pending_submission`,
    });
  }
}

export async function queueHealerReviewOutcomeNotification(params: {
  templateKey:
    | 'healer_review_approved'
    | 'healer_profile_reminder'
    | 'healer_review_changes_requested'
    | 'healer_access_restored'
    | 'healer_access_terminated';
  healerUserId: string;
  healerName: string;
  reason?: string | null;
  reviewTimestamp: string;
}): Promise<void> {
  const healer = await getAuthUserContact(params.healerUserId);

  if (!healer?.email) {
    await persistHealerReviewOutcomeInAppNotification(params);
    logEmailEvent('warn', 'Skipped healer email notification because no email exists.', {
      healerUserId: params.healerUserId,
      templateKey: params.templateKey,
    });
    return;
  }

  await persistHealerReviewOutcomeInAppNotification(params);

  switch (params.templateKey) {
    case 'healer_review_approved':
      await queueEmailNotification({
        templateKey: params.templateKey,
        recipientRole: 'healer',
        recipientUserId: params.healerUserId,
        toEmail: healer.email,
        payload: {
          healer_name: params.healerName,
          healer_dashboard_url: buildAppUrl('/healer'),
        },
        idempotencyKey: `healer_review_approved:${params.healerUserId}:${params.reviewTimestamp}`,
      });
      return;
    case 'healer_profile_reminder':
      await queueEmailNotification({
        templateKey: params.templateKey,
        recipientRole: 'healer',
        recipientUserId: params.healerUserId,
        toEmail: healer.email,
        payload: {
          healer_name: params.healerName,
          reminder_message:
            params.reason?.trim() || 'Please review your healer profile details and update any missing information.',
          healer_onboarding_url: buildAppUrl('/healer/onboarding'),
        },
        idempotencyKey: `${params.templateKey}:${params.healerUserId}:${params.reviewTimestamp}`,
      });
      return;
    case 'healer_review_changes_requested':
      await queueEmailNotification({
        templateKey: params.templateKey,
        recipientRole: 'healer',
        recipientUserId: params.healerUserId,
        toEmail: healer.email,
        payload: {
          healer_name: params.healerName,
          reason: params.reason?.trim() || 'Please review your profile details and try again.',
          healer_onboarding_url: buildAppUrl('/healer/onboarding'),
        },
        idempotencyKey: `${params.templateKey}:${params.healerUserId}:${params.reviewTimestamp}`,
      });
      return;
    case 'healer_access_restored':
      await queueEmailNotification({
        templateKey: params.templateKey,
        recipientRole: 'healer',
        recipientUserId: params.healerUserId,
        toEmail: healer.email,
        payload: {
          healer_name: params.healerName,
          healer_dashboard_url: buildAppUrl('/healer'),
        },
        idempotencyKey: `healer_access_restored:${params.healerUserId}:${params.reviewTimestamp}`,
      });
      return;
    case 'healer_access_terminated':
      await queueEmailNotification({
        templateKey: params.templateKey,
        recipientRole: 'healer',
        recipientUserId: params.healerUserId,
        toEmail: healer.email,
        payload: {
          healer_name: params.healerName,
          reason: params.reason?.trim() || 'Please contact the SheHealy team for more details.',
        },
        idempotencyKey: `healer_access_terminated:${params.healerUserId}:${params.reviewTimestamp}`,
      });
      return;
    default: {
      const exhaustiveCheck: never = params.templateKey;
      throw new Error(`Unsupported healer review outcome template: ${exhaustiveCheck}`);
    }
  }
}

export async function queueHealerPayoutProcessedNotification(params: {
  healerUserId: string;
  healerName: string;
  payoutId: string;
  paidAt: string;
  transferReference: string;
  healerPayoutSubunits: number;
  currency: string;
  paymentCount: number;
  periodFrom: string | null;
  periodTo: string | null;
}): Promise<QueueEmailNotificationResult | null> {
  await persistUserNotificationEvent({
    key: 'healer_payout_processed',
    recipientRole: 'healer',
    recipientUserId: params.healerUserId,
    notificationId: `healer_payout_processed:${params.payoutId}`,
    timestamp: params.paidAt,
    href: '/healer/earnings',
  });

  const healer = await getAuthUserContact(params.healerUserId);

  if (!healer?.email) {
    logEmailEvent('warn', 'Skipped healer payout processed email because no email exists.', {
      healerUserId: params.healerUserId,
      payoutId: params.payoutId,
    });
    return null;
  }

  return queueEmailNotification({
    templateKey: 'healer_payout_processed',
    recipientRole: 'healer',
    recipientUserId: params.healerUserId,
    toEmail: healer.email,
    payload: {
      healer_name: params.healerName,
      payout_id: params.payoutId,
      paid_at: params.paidAt,
      transfer_reference: params.transferReference,
      healer_payout_subunits: params.healerPayoutSubunits,
      currency: params.currency,
      payment_count: params.paymentCount,
      period_from: params.periodFrom,
      period_to: params.periodTo,
      healer_earnings_url: buildAppUrl('/healer/earnings'),
    },
    idempotencyKey: `healer_payout_processed:${params.payoutId}`,
  });
}

async function persistHealerReviewOutcomeInAppNotification(params: {
  templateKey:
    | 'healer_review_approved'
    | 'healer_profile_reminder'
    | 'healer_review_changes_requested'
    | 'healer_access_restored'
    | 'healer_access_terminated';
  healerUserId: string;
  healerName: string;
  reason?: string | null;
  reviewTimestamp: string;
}): Promise<void> {
  await persistUserNotificationEvent({
    key: params.templateKey,
    recipientRole: 'healer',
    recipientUserId: params.healerUserId,
    notificationId: `${params.templateKey}:${params.healerUserId}:${params.reviewTimestamp}`,
    timestamp: params.reviewTimestamp,
    href:
      params.templateKey === 'healer_review_changes_requested' ||
      params.templateKey === 'healer_profile_reminder'
        ? '/healer/onboarding'
        : '/healer',
    reason: params.reason ?? null,
  });
}

export async function queueAppointmentRequestedNotification(params: {
  appointmentId: string;
  healieUserId: string;
  healerUserId?: string;
  healerName?: string | null;
  startsAt: string;
  consultationMode: string;
  appointmentStatus?: string;
  consultationUrlPath?: string;
  idempotencyKey?: string;
}): Promise<void> {
  const healie = await getAuthUserContact(params.healieUserId);
  const consultationUrlPath =
    params.consultationUrlPath ??
    getConsultationUrlPathForAppointment({
      appointment: {
        id: params.appointmentId,
        healie_user_id: params.healieUserId,
        healer_user_id: params.healerUserId ?? '',
        mode: params.consultationMode as AppointmentVideoMode,
        status: (params.appointmentStatus ?? 'requested') as AppointmentVideoStatus,
        starts_at: params.startsAt,
        ends_at: null,
      },
      role: 'healie',
    });
  const consultationUrl = buildAppUrl(consultationUrlPath);

  await persistUserNotificationEvent({
    key: 'appointment_requested',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    notificationId: `appointment_requested:${params.appointmentId}`,
    timestamp: params.startsAt,
    href: consultationUrlPath,
    counterpartName:
      params.healerName?.trim() ||
      (params.healerUserId
        ? await getDisplayNameForUser(params.healerUserId, 'SheHealy healer')
        : 'SheHealy healer'),
    consultationMode: params.consultationMode,
    startsAt: params.startsAt,
  });

  // Notify admins in real-time via Slack webhook (if configured)
  await sendAdminWebhookNotification({
    appointmentId: params.appointmentId,
    healieUserId: params.healieUserId,
    healerUserId: params.healerUserId,
    healerName: params.healerName,
    startsAt: params.startsAt,
    consultationMode: params.consultationMode,
  });

  if (!healie?.email) {
    return;
  }

  await queueEmailNotification({
    templateKey: 'appointment_requested',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    toEmail: healie.email,
    payload: {
      healie_name: healie.full_name ?? 'SheHealy healie',
      healer_name:
        params.healerName?.trim() ||
        (params.healerUserId
          ? await getDisplayNameForUser(params.healerUserId, 'SheHealy healer')
          : 'SheHealy healer'),
      starts_at: params.startsAt,
      consultation_mode: params.consultationMode,
      consultation_url: consultationUrl,
    },
    idempotencyKey:
      params.idempotencyKey ?? `appointment_requested:${params.appointmentId}`,
  });
}

export async function queueHealerAppointmentRequestedNotification(params: {
  appointmentId: string;
  healerUserId: string;
  healieUserId: string;
  healerName?: string | null;
  healieName?: string | null;
  startsAt: string;
  consultationMode: string;
  appointmentStatus?: string;
  consultationUrlPath?: string;
  idempotencyKey?: string;
}): Promise<void> {
  const healer = await getAuthUserContact(params.healerUserId);
  const consultationUrlPath =
    params.consultationUrlPath ??
    getConsultationUrlPathForAppointment({
      appointment: {
        id: params.appointmentId,
        healie_user_id: params.healieUserId,
        healer_user_id: params.healerUserId,
        mode: params.consultationMode as AppointmentVideoMode,
        status: (params.appointmentStatus ?? 'requested') as AppointmentVideoStatus,
        starts_at: params.startsAt,
        ends_at: null,
      },
      role: 'healer',
    });
  const consultationUrl = buildAppUrl(consultationUrlPath);
  const healieName =
    params.healieName?.trim() ||
    (await getDisplayNameForUser(params.healieUserId, 'SheHealy healie'));

  await persistUserNotificationEvent({
    key: 'appointment_requested',
    recipientRole: 'healer',
    recipientUserId: params.healerUserId,
    notificationId: `healer_appointment_requested:${params.appointmentId}`,
    timestamp: params.startsAt,
    href: consultationUrlPath,
    counterpartName: healieName,
    consultationMode: params.consultationMode,
    startsAt: params.startsAt,
  });

  if (!healer?.email) {
    return;
  }

  await queueEmailNotification({
    templateKey: 'healer_appointment_requested',
    recipientRole: 'healer',
    recipientUserId: params.healerUserId,
    toEmail: healer.email,
    payload: {
      healer_name:
        params.healerName?.trim() ||
        (await getDisplayNameForUser(params.healerUserId, 'SheHealy healer')),
      healie_name: healieName,
      starts_at: params.startsAt,
      consultation_mode: params.consultationMode,
      consultation_url: consultationUrl,
    },
    idempotencyKey:
      params.idempotencyKey ??
      `healer_appointment_requested:${params.appointmentId}`,
  });
}

export async function queueAppointmentStatusChangedNotification(params: {
  appointmentId: string;
  healieUserId: string;
  healerName: string;
  startsAt: string;
  consultationMode: string;
  previousStatus: string;
  nextStatus: string;
}): Promise<void> {
  if (params.previousStatus === params.nextStatus) {
    return;
  }

  const notificationKey =
    params.nextStatus === 'completed' ? 'appointment_completed' : 'appointment_status_changed';
  await persistUserNotificationEvent({
    key: notificationKey,
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    notificationId: `${notificationKey}:${params.appointmentId}:${params.nextStatus}`,
    timestamp: params.startsAt,
    href: `/healie/consultations/${params.appointmentId}`,
    counterpartName: params.healerName,
    consultationMode: params.consultationMode,
    startsAt: params.startsAt,
    status:
      params.nextStatus === 'confirmed' ||
      params.nextStatus === 'cancelled' ||
      params.nextStatus === 'no_show' ||
      params.nextStatus === 'completed'
        ? params.nextStatus
        : null,
  });

  if (!['confirmed', 'cancelled', 'no_show'].includes(params.nextStatus)) {
    return;
  }

  const healie = await getAuthUserContact(params.healieUserId);

  if (!healie?.email) {
    return;
  }

  await queueEmailNotification({
    templateKey: 'appointment_status_changed',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    toEmail: healie.email,
    payload: {
      healie_name: healie.full_name ?? 'SheHealy healie',
      healer_name: params.healerName,
      starts_at: params.startsAt,
      consultation_mode: params.consultationMode,
      status: params.nextStatus as AppointmentStatusEmailValue,
      consultation_url: buildAppointmentConsultationUrl({
        appointmentId: params.appointmentId,
        role: 'healie',
        consultationMode: params.consultationMode,
        appointmentStatus: params.nextStatus,
        startsAt: params.startsAt,
      }),
    },
    idempotencyKey: `appointment_status_changed:${params.appointmentId}:${params.nextStatus}`,
  });
}

export async function queueHealerAppointmentStatusChangedNotification(params: {
  appointmentId: string;
  healerUserId?: string;
  healieUserId: string;
  healerName?: string;
  healieName?: string | null;
  startsAt: string;
  consultationMode: string;
  previousStatus: string;
  nextStatus: string;
}): Promise<void> {
  const healerUserId = params.healerUserId;
  const healerName = params.healerName;

  if (!healerUserId || !healerName) {
    throw new Error('healerUserId and healerName are required.');
  }

  if (params.previousStatus === params.nextStatus) {
    return;
  }

  await persistUserNotificationEvent({
    key: 'appointment_status_changed',
    recipientRole: 'healer',
    recipientUserId: healerUserId,
    notificationId: `healer_appointment_status_changed:${params.appointmentId}:${params.nextStatus}`,
    timestamp: params.startsAt,
    href: `/healer/consultations/${params.appointmentId}`,
    counterpartName:
      params.healieName?.trim() ||
      (await getDisplayNameForUser(params.healieUserId, 'SheHealy healie')),
    consultationMode: params.consultationMode,
    startsAt: params.startsAt,
    status:
      params.nextStatus === 'confirmed' ||
      params.nextStatus === 'cancelled' ||
      params.nextStatus === 'no_show'
        ? params.nextStatus
        : null,
  });

  if (!['confirmed', 'cancelled', 'no_show'].includes(params.nextStatus)) {
    return;
  }

  const healer = await getAuthUserContact(healerUserId);

  if (!healer?.email) {
    return;
  }

  await queueEmailNotification({
    templateKey: 'healer_appointment_status_changed',
    recipientRole: 'healer',
    recipientUserId: healerUserId,
    toEmail: healer.email,
    payload: {
      healer_name: healerName,
      healie_name:
        params.healieName?.trim() ||
        (await getDisplayNameForUser(params.healieUserId, 'SheHealy healie')),
      starts_at: params.startsAt,
      consultation_mode: params.consultationMode,
      status: params.nextStatus as AppointmentStatusEmailValue,
      consultation_url: buildAppointmentConsultationUrl({
        appointmentId: params.appointmentId,
        role: 'healer',
        consultationMode: params.consultationMode,
        appointmentStatus: params.nextStatus,
        startsAt: params.startsAt,
      }),
    },
    idempotencyKey: `healer_appointment_status_changed:${params.appointmentId}:${params.nextStatus}`,
  });
}

export async function queueAppointmentRescheduledNotifications(params: {
  appointmentId: string;
  healieUserId: string;
  healerUserId: string;
  healieName: string;
  healerName: string;
  previousStartsAt: string;
  nextStartsAt: string;
  consultationMode: string;
  notifyHealie?: boolean;
  notifyHealer?: boolean;
}): Promise<QueueEmailNotificationResult[]> {
  const [healie, healer] = await Promise.all([
    getAuthUserContact(params.healieUserId),
    getAuthUserContact(params.healerUserId),
  ]);
  const results: QueueEmailNotificationResult[] = [];

  if (params.notifyHealie ?? true) {
    await persistUserNotificationEvent({
      key: 'appointment_rescheduled',
      recipientRole: 'healie',
      recipientUserId: params.healieUserId,
      notificationId: `appointment_rescheduled:${params.appointmentId}:healie:${params.nextStartsAt}`,
      timestamp: params.nextStartsAt,
      href: `/healie/consultations/${params.appointmentId}`,
      counterpartName: params.healerName,
      consultationMode: params.consultationMode,
      previousStartsAt: params.previousStartsAt,
      nextStartsAt: params.nextStartsAt,
    });
  }

  if (params.notifyHealer ?? true) {
    await persistUserNotificationEvent({
      key: 'appointment_rescheduled',
      recipientRole: 'healer',
      recipientUserId: params.healerUserId,
      notificationId: `appointment_rescheduled:${params.appointmentId}:healer:${params.nextStartsAt}`,
      timestamp: params.nextStartsAt,
      href: `/healer/consultations/${params.appointmentId}`,
      counterpartName: params.healieName,
      consultationMode: params.consultationMode,
      previousStartsAt: params.previousStartsAt,
      nextStartsAt: params.nextStartsAt,
    });
  }

  if ((params.notifyHealie ?? true) && healie?.email) {
    results.push(
      await queueEmailNotification({
        templateKey: 'appointment_rescheduled',
        recipientRole: 'healie',
        recipientUserId: params.healieUserId,
        toEmail: healie.email,
        payload: {
          audience: 'healie',
          recipient_name: healie.full_name ?? params.healieName,
          counterpart_name: params.healerName,
          previous_starts_at: params.previousStartsAt,
          next_starts_at: params.nextStartsAt,
          consultation_mode: params.consultationMode,
          consultation_url: buildAppointmentConsultationUrl({
            appointmentId: params.appointmentId,
            role: 'healie',
            consultationMode: params.consultationMode,
            appointmentStatus: 'confirmed',
            startsAt: params.nextStartsAt,
          }),
        },
        idempotencyKey: `appointment_rescheduled:${params.appointmentId}:healie:${params.healerUserId}:${params.nextStartsAt}`,
      })
    );
  }

  if ((params.notifyHealer ?? true) && healer?.email) {
    results.push(
      await queueEmailNotification({
        templateKey: 'appointment_rescheduled',
        recipientRole: 'healer',
        recipientUserId: params.healerUserId,
        toEmail: healer.email,
        payload: {
          audience: 'healer',
          recipient_name: params.healerName,
          counterpart_name: params.healieName,
          previous_starts_at: params.previousStartsAt,
          next_starts_at: params.nextStartsAt,
          consultation_mode: params.consultationMode,
          consultation_url: buildAppointmentConsultationUrl({
            appointmentId: params.appointmentId,
            role: 'healer',
            consultationMode: params.consultationMode,
            appointmentStatus: 'confirmed',
            startsAt: params.nextStartsAt,
          }),
        },
        idempotencyKey: `appointment_rescheduled:${params.appointmentId}:healer:${params.healerUserId}:${params.nextStartsAt}`,
      })
    );
  }

  return results;
}

export async function queueAppointmentRefundInitiatedNotification(params: {
  appointmentId: string;
  healieUserId: string;
  healerUserId: string;
  startsAt: string;
  consultationMode: string;
  refundAmountSubunits: number;
  currency: string;
  refundStatus: 'initiated' | 'completed';
  providerRefundId: string;
}): Promise<QueueEmailNotificationResult | null> {
  const healie = await getAuthUserContact(params.healieUserId);
  const refundAmountText = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: params.currency || 'INR',
    maximumFractionDigits: 2,
  }).format(Math.max(0, params.refundAmountSubunits) / 100);

  await persistUserNotificationEvent({
    key: 'appointment_refund_initiated',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    notificationId: `appointment_refund_initiated:${params.appointmentId}:${params.providerRefundId}:${params.refundStatus}`,
    timestamp: new Date().toISOString(),
    href: `/healie/consultations/${params.appointmentId}`,
    refundAmountText,
  });

  if (!healie?.email) {
    return null;
  }

  return queueEmailNotification({
    templateKey: 'appointment_refund_initiated',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    toEmail: healie.email,
    payload: {
      healie_name: healie.full_name ?? 'SheHealy healie',
      starts_at: params.startsAt,
      consultation_mode: params.consultationMode,
      refund_amount_subunits: params.refundAmountSubunits,
      currency: params.currency,
      refund_status: params.refundStatus,
      provider_refund_id: params.providerRefundId,
      consultation_url: buildAppUrl(`/healie/consultations/${params.appointmentId}`),
    },
    idempotencyKey: `appointment_refund_initiated:${params.appointmentId}:${params.providerRefundId}:${params.refundStatus}`,
  });
}

export async function queueConsultationNoteAvailableNotification(params: {
  appointmentId: string;
  healieUserId: string;
  healieName?: string | null;
  healieEmail?: string | null;
  healerName: string;
  startsAt: string;
  followUpPlan?: string | null;
  noteUpdatedAt: string;
}): Promise<QueueEmailNotificationResult | null> {
  await persistUserNotificationEvent({
    key: 'consultation_note_available',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    notificationId: `consultation_note_available:${params.appointmentId}:${params.noteUpdatedAt}`,
    timestamp: params.noteUpdatedAt,
    href: `/healie/consultations/${params.appointmentId}`,
    counterpartName: params.healerName,
  });

  const healie = params.healieEmail
    ? {
        id: params.healieUserId,
        email: params.healieEmail,
        full_name: params.healieName ?? null,
      }
    : await getAuthUserContact(params.healieUserId);

  if (!healie?.email) {
    return null;
  }

  return queueEmailNotification({
    templateKey: 'consultation_note_available',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    toEmail: healie.email,
    payload: {
      healie_name: params.healieName ?? healie.full_name ?? 'SheHealy healie',
      healer_name: params.healerName,
      starts_at: params.startsAt,
      consultation_url: buildAppUrl(`/healie/consultations/${params.appointmentId}`),
      follow_up_plan: params.followUpPlan?.trim() || null,
    },
    idempotencyKey: `consultation_note_available:${params.appointmentId}:${params.noteUpdatedAt}`,
  });
}

export async function queueHealiePrescriptionPdfNotification(params: {
  appointmentId: string;
  healerUserId?: string | null;
  healieUserId: string;
  healieEmail: string;
  healieName: string;
  healerName: string;
  prescriptionEvent: PrescriptionEmailEvent;
  prescriptionUpdatedAt: string;
  appointmentType: string;
  startsAt: string;
  endsAt: string | null;
  consultationMode: string;
  locationLabel: string | null;
  bookingNote: string | null;
  presentingConcern: string | null;
  clinicalObservations: string | null;
  carePlan: string | null;
  additionalNotes: string | null;
  followUpAt: string | null;
  medications: PrescriptionMedicationEmailValue[];
}): Promise<QueueEmailNotificationResult> {
  await Promise.all([
    persistUserNotificationEvent({
      key: 'healie_prescription_pdf',
      recipientRole: 'healie',
      recipientUserId: params.healieUserId,
      notificationId: `healie_prescription_pdf:${params.appointmentId}:${params.prescriptionUpdatedAt}`,
      timestamp: params.prescriptionUpdatedAt,
      href: `/healie/consultations/${params.appointmentId}`,
      counterpartName: params.healerName,
    }),
    persistUserNotificationEvent({
      key: 'prescription_sent_confirmation',
      recipientRole: 'healer',
      recipientUserId: params.healerUserId,
      notificationId: `prescription_sent_confirmation:${params.appointmentId}:${params.prescriptionUpdatedAt}`,
      timestamp: params.prescriptionUpdatedAt,
      href: `/healer/consultations/${params.appointmentId}`,
      counterpartName: params.healieName,
    }),
  ]);

  return queueEmailNotification({
    templateKey: 'healie_prescription_pdf',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    toEmail: params.healieEmail,
    payload: {
      healie_name: params.healieName,
      healer_name: params.healerName,
      prescription_event: params.prescriptionEvent,
      appointment_id: params.appointmentId,
      appointment_type: params.appointmentType,
      starts_at: params.startsAt,
      ends_at: params.endsAt,
      consultation_mode: params.consultationMode,
      location_label: params.locationLabel,
      booking_note: params.bookingNote?.trim() || null,
      presenting_concern: params.presentingConcern?.trim() || null,
      clinical_observations: params.clinicalObservations?.trim() || null,
      care_plan: params.carePlan?.trim() || null,
      additional_notes: params.additionalNotes?.trim() || null,
      follow_up_at: params.followUpAt ?? null,
      medications: params.medications,
      consultation_url: buildAppUrl(`/healie/consultations/${params.appointmentId}`),
    },
    idempotencyKey: `healie_prescription_pdf:${params.appointmentId}:${params.prescriptionUpdatedAt}`,
  });
}

export async function queueHealerHealieCancellationRequestedNotification(params: {
  appointmentId: string;
  healerUserId: string;
  healieName: string;
  startsAt: string;
  consultationMode: string;
  requestedAt: string;
}): Promise<void> {
  const healer = await getAuthUserContact(params.healerUserId);

  await persistUserNotificationEvent({
    key: 'healie_cancellation_requested',
    recipientRole: 'healer',
    recipientUserId: params.healerUserId,
    notificationId: `healie_cancellation_requested:${params.appointmentId}:${params.requestedAt}`,
    timestamp: params.requestedAt,
    href: `/healer/consultations/${params.appointmentId}`,
    counterpartName: params.healieName,
    startsAt: params.startsAt,
    consultationMode: params.consultationMode,
  });

  if (!healer?.email) {
    return;
  }

  await queueEmailNotification({
    templateKey: 'healie_cancellation_requested',
    recipientRole: 'healer',
    recipientUserId: params.healerUserId,
    toEmail: healer.email,
    payload: {
      healie_name: params.healieName,
      starts_at: params.startsAt,
      consultation_mode: params.consultationMode,
      consultation_url: buildAppUrl(`/healer/consultations/${params.appointmentId}`),
    },
    idempotencyKey: `healie_cancellation_requested:${params.appointmentId}:${params.requestedAt}`,
  });
}

export async function queueAppointmentCancellationRequestDeclinedNotification(params: {
  appointmentId: string;
  healieUserId: string;
  healerUserId: string;
  startsAt: string;
  consultationMode: string;
  reason: string;
  reviewedAt: string;
}): Promise<QueueEmailNotificationResult | null> {
  const [healie, healerName] = await Promise.all([
    getAuthUserContact(params.healieUserId),
    getDisplayNameForUser(params.healerUserId, 'SheHealy healer'),
  ]);

  if (!healie?.email) {
    return null;
  }

  return queueEmailNotification({
    templateKey: 'appointment_cancellation_request_declined',
    recipientRole: 'healie',
    recipientUserId: params.healieUserId,
    toEmail: healie.email,
    payload: {
      healie_name: healie.full_name ?? 'SheHealy healie',
      healer_name: healerName,
      starts_at: params.startsAt,
      consultation_mode: params.consultationMode,
      reason: params.reason.trim() || 'The consultation will continue as scheduled.',
      consultation_url: buildAppUrl(`/healie/consultations/${params.appointmentId}`),
    },
    idempotencyKey: `appointment_cancellation_request_declined:${params.appointmentId}:${params.reviewedAt}`,
  });
}

export async function queueUrgentHealieCaseOpenedNotification(params: {
  healieUserId: string;
  summary: string;
  caseUpdatedAt: string;
}): Promise<void> {
  const adminEmails = getAdminAlertEmails();

  if (adminEmails.length === 0) {
    return;
  }

  const healieName = await getDisplayNameForUser(params.healieUserId, 'SheHealy healie');

  await persistAdminNotificationEvent({
    key: 'urgent_healie_case_opened',
    notificationId: `urgent_healie_case_opened:${params.healieUserId}:${params.caseUpdatedAt}`,
    timestamp: params.caseUpdatedAt,
    href: `/admin/healies/${params.healieUserId}`,
    actorName: healieName,
    summary: params.summary,
  });

  for (const adminEmail of adminEmails) {
    await queueEmailNotification({
      templateKey: 'urgent_healie_case_opened',
      recipientRole: 'admin',
      toEmail: adminEmail,
      payload: {
        healie_name: healieName,
        admin_healie_url: buildAppUrl(`/admin/healies/${params.healieUserId}`),
        summary: params.summary,
      },
      idempotencyKey: `urgent_healie_case_opened:${params.healieUserId}:${adminEmail}:${params.caseUpdatedAt}`,
    });
  }
}

export async function queueAppointmentExceptionOpenedNotification(params: {
  appointmentId: string;
  summary: string;
  caseUpdatedAt: string;
}): Promise<void> {
  const adminEmails = getAdminAlertEmails();

  if (adminEmails.length === 0) {
    return;
  }

  const appointment = await getAppointmentLookup(params.appointmentId);

  if (!appointment) {
    return;
  }

  const healieName = await getDisplayNameForUser(
    appointment.healie_user_id,
    'SheHealy healie'
  );
  const healerName = await getDisplayNameForUser(
    appointment.healer_user_id,
    'SheHealy healer'
  );

  await persistAdminNotificationEvent({
    key: 'appointment_exception_opened',
    notificationId: `appointment_exception_opened:${params.appointmentId}:${params.caseUpdatedAt}`,
    timestamp: params.caseUpdatedAt,
    href: `/admin/appointments/${params.appointmentId}`,
    actorName: `${healieName} / ${healerName}`,
    summary: params.summary,
  });

  for (const adminEmail of adminEmails) {
    await queueEmailNotification({
      templateKey: 'appointment_exception_opened',
      recipientRole: 'admin',
      toEmail: adminEmail,
      payload: {
        healie_name: healieName,
        healer_name: healerName,
        admin_appointment_url: buildAppUrl(`/admin/appointments/${params.appointmentId}`),
        summary: params.summary,
      },
      idempotencyKey: `appointment_exception_opened:${params.appointmentId}:${adminEmail}:${params.caseUpdatedAt}`,
    });
  }
}

async function queueDueAppointmentReminderNotifications(): Promise<void> {
  const appointments = await listUpcomingAppointmentsForReminderScan();

  for (const appointment of appointments) {
    for (const window of APPOINTMENT_REMINDER_WINDOWS) {
      if (
        !isReminderWindowDue(
          appointment.starts_at,
          window.targetMinutesBefore,
          window.toleranceMinutes
        )
      ) {
        continue;
      }

      const [healie, healer] = await Promise.all([
        getAuthUserContact(appointment.healie_user_id),
        getAuthUserContact(appointment.healer_user_id),
      ]);
      const healerName = await getHealerDisplayNameForUser(appointment.healer_user_id);
      const healieName =
        healie?.full_name ??
        (await getDisplayNameForUser(appointment.healie_user_id, 'SheHealy healie'));

      await persistUserNotificationEvent({
        key: 'appointment_reminder',
        recipientRole: 'healie',
        recipientUserId: appointment.healie_user_id,
        notificationId: `appointment_reminder:${appointment.id}:healie:${window.key}:${appointment.starts_at}`,
        timestamp: appointment.starts_at,
        href: `/healie/consultations/${appointment.id}`,
        counterpartName: healerName,
        consultationMode: appointment.mode,
        startsAt: appointment.starts_at,
        reminderWindow: window.key,
      });

      await persistUserNotificationEvent({
        key: 'appointment_reminder',
        recipientRole: 'healer',
        recipientUserId: appointment.healer_user_id,
        notificationId: `appointment_reminder:${appointment.id}:healer:${window.key}:${appointment.starts_at}`,
        timestamp: appointment.starts_at,
        href: `/healer/consultations/${appointment.id}`,
        counterpartName: healieName,
        consultationMode: appointment.mode,
        startsAt: appointment.starts_at,
        reminderWindow: window.key,
      });

      if (healie?.email) {
        await queueEmailNotification({
          templateKey: 'appointment_reminder',
          recipientRole: 'healie',
          recipientUserId: appointment.healie_user_id,
          toEmail: healie.email,
          payload: {
            audience: 'healie',
            recipient_name: healie.full_name ?? healieName,
            counterpart_name: healerName,
            starts_at: appointment.starts_at,
            consultation_mode: appointment.mode,
            reminder_window: window.key,
            consultation_url: buildAppointmentConsultationUrl({
              appointmentId: appointment.id,
              role: 'healie',
              consultationMode: appointment.mode,
              appointmentStatus: appointment.status,
              startsAt: appointment.starts_at,
            }),
          },
          idempotencyKey: `appointment_reminder:${appointment.id}:healie:${window.key}:${appointment.starts_at}`,
        });
      }

      if (healer?.email) {
        await queueEmailNotification({
          templateKey: 'appointment_reminder',
          recipientRole: 'healer',
          recipientUserId: appointment.healer_user_id,
          toEmail: healer.email,
          payload: {
            audience: 'healer',
            recipient_name: healerName,
            counterpart_name: healieName,
            starts_at: appointment.starts_at,
            consultation_mode: appointment.mode,
            reminder_window: window.key,
            consultation_url: buildAppointmentConsultationUrl({
              appointmentId: appointment.id,
              role: 'healer',
              consultationMode: appointment.mode,
              appointmentStatus: appointment.status,
              startsAt: appointment.starts_at,
            }),
          },
          idempotencyKey: `appointment_reminder:${appointment.id}:healer:${window.key}:${appointment.starts_at}`,
        });
      }
    }
  }
}

async function queueDueFollowUpReminderNotifications(): Promise<void> {
  const tasks = await listUpcomingFollowUpTasksForReminderScan();

  for (const task of tasks) {
    for (const window of FOLLOW_UP_REMINDER_WINDOWS) {
      if (
        !isReminderWindowDue(task.due_at, window.targetMinutesBefore, window.toleranceMinutes)
      ) {
        continue;
      }

      const healie = await getAuthUserContact(task.healie_user_id);
      const healerName = await getDisplayNameForUser(task.healer_user_id, 'SheHealy healer');

      await persistUserNotificationEvent({
        key: 'follow_up_reminder',
        recipientRole: 'healie',
        recipientUserId: task.healie_user_id,
        notificationId: `follow_up_reminder:${task.id}:${window.key}:${task.due_at}`,
        timestamp: task.due_at,
        href: task.appointment_id
          ? `/healie/consultations/${task.appointment_id}`
          : '/healie/consultations',
        counterpartName: healerName,
        followUpTitle: task.title,
      });

      if (!healie?.email) {
        continue;
      }

      await queueEmailNotification({
        templateKey: 'follow_up_reminder',
        recipientRole: 'healie',
        recipientUserId: task.healie_user_id,
        toEmail: healie.email,
        payload: {
          healie_name: healie.full_name ?? 'SheHealy healie',
          healer_name: healerName,
          due_at: task.due_at,
          follow_up_title: task.title,
          follow_up_notes: task.notes?.trim() || null,
          consultation_url: task.appointment_id
            ? buildAppUrl(`/healie/consultations/${task.appointment_id}`)
            : buildAppUrl('/healie/consultations'),
        },
        idempotencyKey: `follow_up_reminder:${task.id}:${window.key}:${task.due_at}`,
      });
    }
  }
}

async function primeOperationalReminderNotifications(): Promise<void> {
  const jobs = [
    {
      name: 'appointment reminders',
      run: queueDueAppointmentReminderNotifications,
    },
    {
      name: 'follow-up reminders',
      run: queueDueFollowUpReminderNotifications,
    },
  ] as const;

  for (const job of jobs) {
    try {
      await job.run();
    } catch (error) {
      logEmailEvent('error', `Failed to queue ${job.name}.`, {
        error: getSafeErrorMessage(error),
      });
    }
  }
}

export const emailTemplatePreviewExamples: {
  templateKey: EmailTemplateKey;
  recipientRole: EmailRecipientRole;
  payload: EmailNotificationPayloadMap[EmailTemplateKey];
}[] = [
  {
    templateKey: 'healer_review_submitted',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      healer_dashboard_url: buildAppUrl('/healer'),
    },
  },
  {
    templateKey: 'healer_review_approved',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      healer_dashboard_url: buildAppUrl('/healer'),
    },
  },
  {
    templateKey: 'healer_profile_reminder',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      reminder_message:
        'Please complete your consultation fee, specializations, and recurring availability details.',
      healer_onboarding_url: buildAppUrl('/healer/onboarding'),
    },
  },
  {
    templateKey: 'healer_review_required',
    recipientRole: 'admin',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      healer_email: 'maya@example.com',
      admin_healer_url: buildAppUrl('/admin/healers/demo'),
    },
  },
  {
    templateKey: 'healer_review_changes_requested',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      reason: 'Please expand your clinical bio before resubmitting.',
      healer_onboarding_url: buildAppUrl('/healer/onboarding'),
    },
  },
  {
    templateKey: 'healer_access_restored',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      healer_dashboard_url: buildAppUrl('/healer'),
    },
  },
  {
    templateKey: 'healer_access_terminated',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      reason: 'Please contact the SheHealy team for clarification on your account status.',
    },
  },
  {
    templateKey: 'appointment_requested',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      healer_name: 'Dr. Maya Kapoor',
      starts_at: new Date().toISOString(),
      consultation_mode: 'video',
      consultation_url: buildAppUrl('/healie/consultations/demo'),
    },
  },
  {
    templateKey: 'healer_appointment_requested',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      healie_name: 'Aanya',
      starts_at: new Date().toISOString(),
      consultation_mode: 'video',
      consultation_url: buildAppUrl('/healer/consultations/demo'),
    },
  },
  {
    templateKey: 'appointment_status_changed',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      healer_name: 'Dr. Maya Kapoor',
      starts_at: new Date().toISOString(),
      consultation_mode: 'video',
      status: 'confirmed',
      consultation_url: buildAppUrl('/healie/consultations/demo'),
    },
  },
  {
    templateKey: 'healer_appointment_status_changed',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      healie_name: 'Aanya',
      starts_at: new Date().toISOString(),
      consultation_mode: 'video',
      status: 'confirmed',
      consultation_url: buildAppUrl('/healer/consultations/demo'),
    },
  },
  {
    templateKey: 'appointment_rescheduled',
    recipientRole: 'healie',
    payload: {
      audience: 'healie',
      recipient_name: 'Aanya',
      counterpart_name: 'Dr. Maya Kapoor',
      previous_starts_at: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
      next_starts_at: new Date(Date.now() + 48 * 60 * 60_000).toISOString(),
      consultation_mode: 'video',
      consultation_url: buildAppUrl('/healie/consultations/demo'),
    },
  },
  {
    templateKey: 'appointment_reminder',
    recipientRole: 'healie',
    payload: {
      audience: 'healie',
      recipient_name: 'Aanya',
      counterpart_name: 'Dr. Maya Kapoor',
      starts_at: new Date().toISOString(),
      consultation_mode: 'video',
      reminder_window: '24h',
      consultation_url: buildAppUrl('/healie/consultations/demo'),
    },
  },
  {
    templateKey: 'appointment_refund_initiated',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      starts_at: new Date().toISOString(),
      consultation_mode: 'video',
      refund_amount_subunits: 120000,
      currency: 'INR',
      refund_status: 'initiated',
      provider_refund_id: 'rfnd_demo_123',
      consultation_url: buildAppUrl('/healie/consultations/demo'),
    },
  },
  {
    templateKey: 'consultation_note_available',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      healer_name: 'Dr. Maya Kapoor',
      starts_at: new Date().toISOString(),
      consultation_url: buildAppUrl('/healie/consultations/demo'),
      follow_up_plan: 'Follow the care plan and check back in one week.',
    },
  },
  {
    templateKey: 'healie_prescription_pdf',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      healer_name: 'Dr. Maya Kapoor',
      appointment_id: 'demo-appointment',
      appointment_type: 'Follow-up',
      starts_at: new Date().toISOString(),
      ends_at: new Date(Date.now() + 30 * 60_000).toISOString(),
      consultation_mode: 'video',
      location_label: 'Online',
      booking_note: 'Healie asked for a medication review.',
      presenting_concern: 'Persistent sleep disruption and mild restlessness.',
      clinical_observations: 'Symptoms are improving overall with mild evening anxiety.',
      care_plan: 'Continue the current plan and monitor sleep quality over the next two weeks.',
      additional_notes: 'Take medicines after dinner and reach out sooner if symptoms intensify.',
      follow_up_at: new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString(),
      medications: [
        {
          medicine: 'Magnesium glycinate',
          dosage: '400 mg',
          frequency: 'Once daily',
          duration: '14 days',
        },
      ],
      consultation_url: buildAppUrl('/healie/consultations/demo'),
    },
  },
  {
    templateKey: 'follow_up_reminder',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      healer_name: 'Dr. Maya Kapoor',
      due_at: new Date().toISOString(),
      follow_up_title: 'One-week emotional check-in',
      follow_up_notes: 'Please review your care plan and come prepared with any symptom changes.',
      consultation_url: buildAppUrl('/healie/consultations/demo'),
    },
  },
  {
    templateKey: 'healer_payout_processed',
    recipientRole: 'healer',
    payload: {
      healer_name: 'Dr. Maya Kapoor',
      payout_id: 'payout-demo',
      paid_at: new Date().toISOString(),
      transfer_reference: 'UTR123456789',
      healer_payout_subunits: 84000,
      currency: 'INR',
      payment_count: 3,
      period_from: new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString(),
      period_to: new Date().toISOString(),
      healer_earnings_url: buildAppUrl('/healer/earnings'),
    },
  },
  {
    templateKey: 'healie_cancellation_requested',
    recipientRole: 'healer',
    payload: {
      healie_name: 'Aanya',
      starts_at: new Date(Date.now() + 36 * 60 * 60_000).toISOString(),
      consultation_mode: 'video',
      consultation_url: buildAppUrl('/healer/consultations/demo'),
    },
  },
  {
    templateKey: 'appointment_cancellation_request_declined',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      healer_name: 'Dr. Maya Kapoor',
      starts_at: new Date(Date.now() + 36 * 60 * 60_000).toISOString(),
      consultation_mode: 'video',
      reason:
        'The consultation is too close to the scheduled time, so the admin team kept it in place.',
      consultation_url: buildAppUrl('/healie/consultations/demo'),
    },
  },
  {
    templateKey: 'urgent_healie_case_opened',
    recipientRole: 'admin',
    payload: {
      healie_name: 'Aanya',
      admin_healie_url: buildAppUrl('/admin/healies/demo'),
      summary: 'Healie was flagged for urgent manual follow-up after a high-risk assessment signal.',
    },
  },
  {
    templateKey: 'appointment_exception_opened',
    recipientRole: 'admin',
    payload: {
      healie_name: 'Aanya',
      healer_name: 'Dr. Maya Kapoor',
      admin_appointment_url: buildAppUrl('/admin/appointments/demo'),
      summary: 'Healie requested cancellation. Review payment handling before cancelling the consultation.',
    },
  },
  {
    templateKey: 'eiva_subscription_started',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      plan_name: 'Standard',
      amount_subunits: 9900,
      currency: 'INR',
      billing_interval: 'month',
      subscription_id: 'sub_demo_eiva',
      started_at: new Date().toISOString(),
      next_billing_at: new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString(),
      manage_url: buildAppUrl('/healie/profile'),
    },
  },
  {
    templateKey: 'eiva_subscription_cancelled',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      plan_name: 'Standard',
      subscription_id: 'sub_demo_eiva_cancelled',
      access_ends_at: new Date(Date.now() + 20 * 24 * 60 * 60_000).toISOString(),
      manage_url: buildAppUrl('/healie/profile'),
    },
  },
  {
    templateKey: 'eiva_subscription_rejoined',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      plan_name: 'Standard',
      amount_subunits: 9900,
      currency: 'INR',
      billing_interval: 'month',
      subscription_id: 'sub_demo_eiva_rejoined',
      next_billing_at: new Date(Date.now() + 20 * 24 * 60 * 60_000).toISOString(),
      manage_url: buildAppUrl('/healie/profile'),
    },
  },
  {
    templateKey: 'eiva_payment_pending',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      plan_name: 'Standard',
      grace_ends_at: new Date(Date.now() + 3 * 24 * 60 * 60_000).toISOString(),
      manage_url: buildAppUrl('/healie/profile'),
    },
  },
  {
    templateKey: 'eiva_payment_halted',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      plan_name: 'Standard',
      recovery_cancel_at: new Date(Date.now() + 7 * 24 * 60 * 60_000).toISOString(),
      manage_url: buildAppUrl('/healie/profile'),
    },
  },
  {
    templateKey: 'eiva_payment_recovered',
    recipientRole: 'healie',
    payload: {
      healie_name: 'Aanya',
      plan_name: 'Standard',
      manage_url: buildAppUrl('/healie/profile'),
    },
  },
  {
    templateKey: 'admin_invitation',
    recipientRole: 'admin',
    payload: {
      invitee_name: 'Priya Shah',
      inviter_name: 'SheHealy Operations',
      invite_url: 'https://shehealy.com/admin/invite/demo',
      expires_at: new Date(Date.now() + 48 * 60 * 60_000).toISOString(),
    },
  },
];

export { renderEmailTemplate };
