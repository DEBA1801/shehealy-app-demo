import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  getDoctorPayoutDetail,
  type DoctorPayoutDetail,
} from '@/src/features/doctor/lib/doctorPayments';

type DoctorPayoutDetailApiResponse = DoctorPayoutDetail | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ payoutId: string }> }
): Promise<NextResponse<DoctorPayoutDetailApiResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { payoutId } = await context.params;
    const payout = await getDoctorPayoutDetail({
      doctorUserId: user.id,
      payoutId,
    });

    if (!payout) {
      return NextResponse.json({ error: 'Doctor payout not found.' }, { status: 404 });
    }

    return NextResponse.json(payout, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading doctor payout detail:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading doctor payout detail.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
