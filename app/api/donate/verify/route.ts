import { NextRequest, NextResponse } from 'next/server';

import {
  DonationServiceError,
  verifyDonationPayment,
} from '@/src/shared/lib/donationsServer';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';
import { recordOperationalAlert } from '@/src/shared/lib/operationalAlerts';

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export async function POST(request: NextRequest) {
  let body: {
    donationId?: unknown;
    razorpay_payment_id?: unknown;
    razorpay_order_id?: unknown;
    razorpay_signature?: unknown;
  };

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as typeof body;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    !isNonEmptyString(body.donationId) ||
    !isNonEmptyString(body.razorpay_payment_id) ||
    !isNonEmptyString(body.razorpay_order_id) ||
    !isNonEmptyString(body.razorpay_signature)
  ) {
    return NextResponse.json(
      {
        error:
          'donationId, razorpay_payment_id, razorpay_order_id, and razorpay_signature are required.',
      },
      { status: 400 },
    );
  }

  try {
    await enforceRateLimit({
      routeKey: 'donation:verify:ip',
      identifier: getRequestIp(request),
      policy: RATE_LIMIT_POLICIES.donationVerifyIp,
    });
    const result = await verifyDonationPayment({
      donationId: body.donationId.trim(),
      paymentId: body.razorpay_payment_id.trim(),
      orderId: body.razorpay_order_id.trim(),
      signature: body.razorpay_signature.trim(),
    });

    return NextResponse.json(
      { success: true, duplicate: result.duplicate },
      { status: 200 },
    );
  } catch (error) {
    console.error('Error verifying donation payment:', error);
    void recordOperationalAlert({
      category: 'payment_verification',
      fingerprint:
        error instanceof DonationServiceError
          ? `donation:${error.statusCode}`
          : 'donation:unexpected',
      message: 'Donation payment verification failed.',
      metadata: {
        status_code:
          error instanceof DonationServiceError ? error.statusCode : 500,
      },
      severity:
        error instanceof DonationServiceError && error.statusCode < 500
          ? 'warning'
          : 'critical',
    });
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    if (error instanceof DonationServiceError) {
      return NextResponse.json(
        {
          error:
            error.statusCode >= 500
              ? 'Unable to verify the payment right now.'
              : error.message,
        },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { error: 'Unable to verify the payment right now.' },
      { status: 500 },
    );
  }
}
