import { NextRequest, NextResponse } from 'next/server';

import { getCustomerSafeErrorMessage } from '@/src/shared/lib/customerSafeErrors';

import {
  HealieAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import { verifyAppointmentCheckoutPayment } from '@/src/shared/lib/payments/appointmentPayments';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';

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

export const POST = withRouteMonitoring(
  {
    routeKey: 'payment_verify',
    slowThresholdMs: 3000,
  },
  async (
    request: NextRequest,
    context: RouteContext
  ): Promise<NextResponse<VerifyPaymentResponse>> => {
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
        healieUserId: user.id,
        razorpayPaymentId: body.razorpay_payment_id.trim(),
        razorpayOrderId: body.razorpay_order_id.trim(),
        razorpaySignature: body.razorpay_signature.trim(),
      });

      return NextResponse.json({ success: true }, { status: 200 });
    } catch (error) {
      console.error('Unexpected error while verifying Razorpay payment:', error);

      if (error instanceof HealieAuthError) {
        return NextResponse.json({ error: error.message }, { status: error.statusCode });
      }

      if (error instanceof Error && error.message === 'Supabase request timed out.') {
        return NextResponse.json(
          { error: 'Timed out while verifying the payment.' },
          { status: 504 }
        );
      }

      const status =
        error instanceof Error &&
        (
          error.message === 'payment was not found for this appointment.' ||
          error.message === 'Razorpay order does not match this appointment.' ||
          error.message === 'This payment hold has expired. Please choose the slot again.' ||
          error.message === 'Razorpay payment signature verification failed.'
        )
          ? 400
          : 500;

      const message = status === 500
        ? getCustomerSafeErrorMessage(error, 'Unable to verify your payment right now. Please try again shortly.')
        : (error instanceof Error ? error.message : 'Internal server error.');

      return NextResponse.json(
        { error: message },
        { status }
      );
    }
  }
);
