import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  HEALER_PAYOUTS_PAGE_SIZE,
  listHealerPayouts,
  type HealerPayoutListResponse,
} from '@/src/features/healer/lib/healerPayments';

type HealerPayoutsApiResponse = HealerPayoutListResponse | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealerPayoutsApiResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const payouts = await listHealerPayouts({
      healerUserId: user.id,
      status: request.nextUrl.searchParams.get('status'),
      page: Number(request.nextUrl.searchParams.get('page') ?? '1'),
      limit: Number(request.nextUrl.searchParams.get('limit') ?? HEALER_PAYOUTS_PAGE_SIZE),
    });

    return NextResponse.json(payouts, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading healer payouts:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading healer payouts.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
