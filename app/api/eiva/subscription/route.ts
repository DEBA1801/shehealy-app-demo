import { NextRequest, NextResponse } from "next/server";

import {
  cancelEivaSubscription,
  createEivaStandardSubscription,
  getEivaSubscriptionSummary,
  rejoinEivaStandardSubscription,
} from "@/src/features/healie/lib/eivaSubscriptions";
import {
  HealieAuthError,
  requireAuthenticatedUserFromRequest,
} from "@/src/features/healie/lib/healieAuth";

function errorResponse(error: unknown): NextResponse {
  const message =
    error instanceof Error
      ? error.message
      : "Unable to manage the EIVA subscription.";
  const status =
    error instanceof HealieAuthError
      ? error.statusCode
      : message.includes("no active")
        ? 409
        : 500;

  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    return NextResponse.json(
      await getEivaSubscriptionSummary(user.id),
      { status: 200 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const checkout = await createEivaStandardSubscription(user.id);

    return NextResponse.json(
      {
        checkout,
        prefill: {
          name:
            typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : "",
          email: user.email ?? "",
          contact: user.phone ?? "",
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    return NextResponse.json(await cancelEivaSubscription(user.id), {
      status: 200,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const checkout = await rejoinEivaStandardSubscription(user.id);

    return NextResponse.json(
      {
        checkout,
        prefill: {
          name:
            typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : "",
          email: user.email ?? "",
          contact: user.phone ?? "",
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
