import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  getHealerEarningsData,
  type HealerEarningsResponse,
} from '@/src/features/healer/lib/healerPayments';

type HealerEarningsApiResponse = HealerEarningsResponse | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealerEarningsApiResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const earnings = await getHealerEarningsData({
      healerUserId: user.id,
      range: request.nextUrl.searchParams.get('range'),
    });

    return NextResponse.json(earnings, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading healer earnings:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading healer earnings.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
