import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  getHealerAppointmentsIndex,
  type HealerAppointmentsIndexResponse,
} from '@/src/features/healer/lib/healerPortal';

type HealerAppointmentsApiResponse = HealerAppointmentsIndexResponse | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealerAppointmentsApiResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const appointments = await getHealerAppointmentsIndex(user.id);

    return NextResponse.json(appointments, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading healer appointments:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading the healer appointments.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
