import { NextRequest, NextResponse } from 'next/server';

import { handleRazorpayWebhook } from '@/src/shared/lib/payments/appointmentPayments';

type RazorpayWebhookResponse =
  | { success: true; duplicate: boolean }
  | { error: string };

export async function POST(
  request: NextRequest
): Promise<NextResponse<RazorpayWebhookResponse>> {
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature');
  const eventId = request.headers.get('x-razorpay-event-id');

  try {
    const result = await handleRazorpayWebhook({
      rawBody,
      signature,
      eventId,
    });

    return NextResponse.json(
      { success: true, duplicate: result.duplicate },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while processing Razorpay webhook:', error);

    const message = error instanceof Error ? error.message : 'Internal server error.';
    const status = message.includes('signature') ? 400 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
