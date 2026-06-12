import { NextRequest, NextResponse } from 'next/server';

import { HealerAuthError, requireAuthenticatedHealerFromRequest } from '@/src/features/healer/lib/healerAuth';
import {
  getHealerHealieProfileDetail,
  type HealerHealieProfileDetail,
} from '@/src/features/healer/lib/healerPortal';

type HealerHealieProfileResponse =
  | HealerHealieProfileDetail
  | { error: string };

type RouteContext = {
  params: Promise<{
    healieUserId: string;
  }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<HealerHealieProfileResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { healieUserId } = await context.params;
    const detail = await getHealerHealieProfileDetail({
      healerUserId: user.id,
      healieUserId,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading healer healie profile:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
