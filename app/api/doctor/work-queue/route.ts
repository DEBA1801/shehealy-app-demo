import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  getDoctorWorkQueue,
  type DoctorWorkQueueResponse,
} from '@/src/features/doctor/lib/doctorPortal';

type DoctorWorkQueueApiResponse = DoctorWorkQueueResponse | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorWorkQueueApiResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const queue = await getDoctorWorkQueue(user.id);

    return NextResponse.json(queue, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading doctor work queue:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading the doctor work queue.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
