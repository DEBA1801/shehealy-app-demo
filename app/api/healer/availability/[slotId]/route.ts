import { NextRequest, NextResponse } from 'next/server';

import { HealerAuthError, requireAuthenticatedHealerFromRequest } from '@/src/features/healer/lib/healerAuth';
import {
  type HealerAvailabilitySlot,
  updateHealerAvailabilitySlot,
} from '@/src/features/healer/lib/healerPortal';

type HealerAvailabilityItemResponse =
  | { slot: HealerAvailabilitySlot }
  | { error: string };

type RouteContext = {
  params: Promise<{
    slotId: string;
  }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<HealerAvailabilityItemResponse>> {
  let body: {
    status?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    typeof body.status !== 'string' ||
    !['available', 'blocked', 'cancelled'].includes(body.status)
  ) {
    return NextResponse.json({ error: 'Please select a valid status.' }, { status: 400 });
  }


  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { slotId } = await context.params;
    const slot = await updateHealerAvailabilitySlot({
      healerUserId: user.id,
      slotId,
      status: body.status as 'available' | 'blocked' | 'cancelled',
    });

    return NextResponse.json({ slot }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating healer slot:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
