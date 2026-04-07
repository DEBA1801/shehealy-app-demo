import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import type { AdminEmailListResponse } from '@/src/features/admin/lib/adminDoctors';
import { listEmailNotificationsForAdmin } from '@/src/shared/lib/notifications';
import type {
  EmailDeliveryStatus,
  EmailQueueStatus,
  EmailRecipientRole,
  EmailTemplateKey,
} from '@/src/shared/lib/notifications/types';

type AdminEmailApiResponse = AdminEmailListResponse | { error: string };

function parseValue<T extends string>(
  value: string | null,
  allowed: readonly T[]
): T | 'all' | null {
  if (!value || value === 'all') {
    return null;
  }

  return allowed.includes(value as T) ? (value as T) : null;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminEmailApiResponse>> {
  try {
    await requireAdminUserFromRequest(request);

    const queueStatus = parseValue<EmailQueueStatus>(
      request.nextUrl.searchParams.get('queue_status'),
      ['pending', 'processing', 'sent', 'failed', 'cancelled']
    );
    const deliveryStatus = parseValue<EmailDeliveryStatus>(
      request.nextUrl.searchParams.get('delivery_status'),
      ['queued', 'sent', 'delivered', 'bounced', 'complained', 'suppressed', 'unknown']
    );
    const recipientRole = parseValue<EmailRecipientRole>(
      request.nextUrl.searchParams.get('recipient_role'),
      ['doctor', 'patient', 'admin']
    );
    const templateKey = parseValue<EmailTemplateKey>(
      request.nextUrl.searchParams.get('template_key'),
      [
        'doctor_review_submitted',
        'doctor_review_approved',
        'doctor_review_changes_requested',
        'doctor_review_rejected',
        'doctor_access_restored',
        'doctor_access_terminated',
        'doctor_review_required',
        'appointment_requested',
        'doctor_appointment_requested',
        'appointment_status_changed',
        'doctor_appointment_status_changed',
        'appointment_rescheduled',
        'appointment_reminder',
        'consultation_note_available',
        'follow_up_reminder',
        'urgent_patient_case_opened',
        'appointment_exception_opened',
      ]
    );

    const items = await listEmailNotificationsForAdmin({
      queueStatus,
      deliveryStatus,
      recipientRole,
      templateKey,
      recipientEmail: request.nextUrl.searchParams.get('recipient_email'),
      dateFrom: request.nextUrl.searchParams.get('date_from'),
      dateTo: request.nextUrl.searchParams.get('date_to'),
    });

    return NextResponse.json({ items }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin email queue:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
