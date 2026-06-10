import { NextRequest, NextResponse } from 'next/server';

import { HealerAuthError, requireAuthenticatedHealerFromRequest } from '@/src/features/healer/lib/healerAuth';
import {
  getHealerPatientProfileDetail,
  type HealerPatientProfileDetail,
} from '@/src/features/healer/lib/healerPortal';

type HealerPatientProfileResponse =
  | HealerPatientProfileDetail
  | { error: string };

type RouteContext = {
  params: Promise<{
    patientUserId: string;
  }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<HealerPatientProfileResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { patientUserId } = await context.params;
    const detail = await getHealerPatientProfileDetail({
      healerUserId: user.id,
      healieUserId: patientUserId,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading healer patient profile:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
