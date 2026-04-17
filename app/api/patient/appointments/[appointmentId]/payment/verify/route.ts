import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { verifyAppointmentCheckoutPayment } from '@/src/shared/lib/payments/appointmentPayments';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type VerifyPaymentResponse =
  | { success: true }
  | { error: string };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export async function POST(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<VerifyPaymentResponse>> {
  const { appointmentId } = await context.params;

  if (!appointmentId?.trim()) {
    return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
  }

  let body: {
    razorpay_payment_id?: unknown;
    razorpay_order_id?: unknown;
    razorpay_signature?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    !isNonEmptyString(body.razorpay_payment_id) ||
    !isNonEmptyString(body.razorpay_order_id) ||
    !isNonEmptyString(body.razorpay_signature)
  ) {
    return NextResponse.json(
      { error: 'Razorpay payment id, order id, and signature are required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);

    await verifyAppointmentCheckoutPayment({
      appointmentId: appointmentId.trim(),
      patientUserId: user.id,
      razorpayPaymentId: body.razorpay_payment_id.trim(),
      razorpayOrderId: body.razorpay_order_id.trim(),
      razorpaySignature: body.razorpay_signature.trim(),
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while verifying Razorpay payment:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 400 }
    );
  }
}
