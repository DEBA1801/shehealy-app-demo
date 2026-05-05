import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  getDoctorEarningsData,
  type DoctorEarningsResponse,
} from '@/src/features/doctor/lib/doctorPayments';

type DoctorEarningsApiResponse = DoctorEarningsResponse | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorEarningsApiResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const earnings = await getDoctorEarningsData({
      doctorUserId: user.id,
      range: request.nextUrl.searchParams.get('range'),
    });

    return NextResponse.json(earnings, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading doctor earnings:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading doctor earnings.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
