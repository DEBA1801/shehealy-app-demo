import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import { listHealers } from '@/src/shared/lib/healers';

type HealieHealerSummaryResponse =
  | {
      authenticated: true;
      available_count: number;
      preview_healer: {
        name: string;
        photo_url: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealieHealerSummaryResponse>> {
  try {
    await requireAuthenticatedUserFromRequest(request);

    const healers = await listHealers();
    const availableHealers = healers.filter((healer) => healer.slots.length > 0);
    const previewHealer = availableHealers[0] ?? null;

    return NextResponse.json(
      {
        authenticated: true,
        available_count: availableHealers.length,
        preview_healer: previewHealer
          ? {
              name: previewHealer.name,
              photo_url: previewHealer.photoUrl,
            }
          : null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while loading healie healer summary:', error);

    if (error instanceof HealieAuthError) {
      return NextResponse.json(
        { authenticated: false, error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        authenticated: false,
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
