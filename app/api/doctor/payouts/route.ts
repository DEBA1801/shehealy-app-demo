import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  DOCTOR_PAYOUTS_PAGE_SIZE,
  listDoctorPayouts,
  type DoctorPayoutListResponse,
} from '@/src/features/doctor/lib/doctorPayments';

type DoctorPayoutsApiResponse = DoctorPayoutListResponse | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorPayoutsApiResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const payouts = await listDoctorPayouts({
      doctorUserId: user.id,
      status: request.nextUrl.searchParams.get('status'),
      page: Number(request.nextUrl.searchParams.get('page') ?? '1'),
      limit: Number(request.nextUrl.searchParams.get('limit') ?? DOCTOR_PAYOUTS_PAGE_SIZE),
    });

    return NextResponse.json(payouts, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading doctor payouts:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading doctor payouts.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
