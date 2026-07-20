import { NextRequest, NextResponse } from 'next/server';

import { handleRazorpayWebhook } from '@/src/shared/lib/payments/appointmentPayments';
import { handleEivaSubscriptionWebhook } from '@/src/features/healie/lib/eivaSubscriptions';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';
import { recordOperationalAlert } from '@/src/shared/lib/operationalAlerts';

type RazorpayWebhookResponse =
  | { success: true; duplicate: boolean }
  | { error: string };

export const POST = withRouteMonitoring(
  {
    routeKey: 'payment_webhook',
    slowThresholdMs: 3000,
  },
  async (request: NextRequest): Promise<NextResponse<RazorpayWebhookResponse>> => {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature');
    const eventId = request.headers.get('x-razorpay-event-id');

    try {
      const event = JSON.parse(rawBody) as { event?: unknown };
      const isSubscriptionEvent =
        typeof event.event === 'string' &&
        event.event.startsWith('subscription.');
      const result = await (isSubscriptionEvent
        ? handleEivaSubscriptionWebhook({
            rawBody,
            signature,
            eventId,
          })
        : handleRazorpayWebhook({
            rawBody,
            signature,
            eventId,
          }));

      return NextResponse.json(
        { success: true, duplicate: result.duplicate },
        { status: 200 }
      );
    } catch (error) {
      console.error('Unexpected error while processing Razorpay webhook:', error);

      const message = error instanceof Error ? error.message : 'Internal server error.';
      void recordOperationalAlert({
        category: 'payment_webhook',
        fingerprint: message.includes('signature') ? 'invalid_signature' : 'processing_failure',
        message: 'Razorpay webhook processing failed.',
        metadata: { has_event_id: Boolean(eventId) },
        severity: message.includes('signature') ? 'warning' : 'critical',
      });
      const status =
        message === 'Supabase request timed out.'
          ? 504
          : message.includes('signature')
            ? 400
            : 500;

      return NextResponse.json({ error: message }, { status });
    }
  }
);
