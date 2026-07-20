import { NextRequest, NextResponse } from "next/server";

import {
  attachGuestTokenCookie,
  getEivaEntitlement,
  getOrCreateGuestToken,
} from "@/src/features/healie/lib/eivaEntitlements";
import {
  getAuthenticatedUserFromRequest,
  HealieAuthError,
} from "@/src/features/healie/lib/healieAuth";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (user) {
      const entitlement = await getEivaEntitlement({ userId: user.id });
      return NextResponse.json({ entitlement }, { status: 200 });
    }

    const guest = getOrCreateGuestToken(request);
    const entitlement = await getEivaEntitlement({
      guestToken: guest.token,
    });
    const response = NextResponse.json({ entitlement }, { status: 200 });
    attachGuestTokenCookie(response, guest.token);
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load EIVA access.",
      },
      { status: error instanceof HealieAuthError ? error.statusCode : 500 },
    );
  }
}
