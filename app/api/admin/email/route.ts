import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { listEmailNotificationsForAdmin } from '@/src/shared/lib/notifications';
import type {
  EmailDeliveryStatus,
  EmailNotificationFilters,
  EmailQueueStatus,
  EmailRecipientRole,
  EmailTemplateKey,
} from '@/src/shared/lib/notifications/types';

function getOptionalParam(request: NextRequest, key: string): string | null {
  const value = request.nextUrl.searchParams.get(key)?.trim();
  return value ? value : null;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdminUserFromRequest(request);

    const filters: EmailNotificationFilters = {
      queueStatus: getOptionalParam(request, 'queue_status') as EmailQueueStatus | 'all' | null,
      deliveryStatus: getOptionalParam(request, 'delivery_status') as
        | EmailDeliveryStatus
        | 'all'
        | null,
      templateKey: getOptionalParam(request, 'template_key') as EmailTemplateKey | 'all' | null,
      recipientRole: getOptionalParam(request, 'recipient_role') as
        | EmailRecipientRole
        | 'all'
        | null,
      recipientEmail: getOptionalParam(request, 'recipient_email'),
      dateFrom: getOptionalParam(request, 'date_from'),
      dateTo: getOptionalParam(request, 'date_to'),
    };

    const notifications = await listEmailNotificationsForAdmin(filters);
    return NextResponse.json(notifications, { status: 200 });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 },
    );
  }
}
