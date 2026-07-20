import { NextRequest, NextResponse } from "next/server";

import {
  HealieAuthError,
  requireAuthenticatedUserFromRequest,
} from "@/src/features/healie/lib/healieAuth";
import { verifyEivaSubscriptionCheckout } from "@/src/features/healie/lib/eivaSubscriptions";

type VerifyBody = {
  razorpay_payment_id?: unknown;
  razorpay_subscription_id?: unknown;
  razorpay_signature?: unknown;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: VerifyBody;

  try {
    body = (await request.json()) as VerifyBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (
    !isNonEmptyString(body.razorpay_payment_id) ||
    !isNonEmptyString(body.razorpay_subscription_id) ||
    !isNonEmptyString(body.razorpay_signature)
  ) {
    return NextResponse.json(
      { error: "Razorpay subscription verification details are required." },
      { status: 400 },
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const entitlement = await verifyEivaSubscriptionCheckout({
      userId: user.id,
      paymentId: body.razorpay_payment_id.trim(),
      subscriptionId: body.razorpay_subscription_id.trim(),
      signature: body.razorpay_signature.trim(),
    });

    return NextResponse.json({ entitlement }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to verify the EIVA subscription.";
    const status =
      error instanceof HealieAuthError
        ? error.statusCode
        : message.includes("signature") || message.includes("belong")
          ? 400
          : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
