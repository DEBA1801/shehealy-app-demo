import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  getHealerPayoutDetail,
  type HealerPayoutDetail,
} from '@/src/features/healer/lib/healerPayments';

type HealerPayoutDetailResponse = HealerPayoutDetail | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ payoutId: string }> }
): Promise<NextResponse<HealerPayoutDetailResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { payoutId } = await context.params;
    const payout = await getHealerPayoutDetail({
      healerUserId: user.id,
      payoutId,
    });

    if (!payout) {
      return NextResponse.json({ error: 'Healer payout not found.' }, { status: 404 });
    }

    return NextResponse.json(payout, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading healer payout detail:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading healer payout detail.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
