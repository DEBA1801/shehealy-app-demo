import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  createAdminHealerPayoutBatch,
  listAdminHealerPayouts,
  normalizeAdminHealerPayoutCreateInput,
  normalizeAdminHealerPayoutListParams,
  type AdminHealerPayoutBatchDetail,
  type AdminHealerPayoutListResponse,
} from '@/src/features/admin/lib/adminHealerPayouts';

type HealerPayoutsResponse =
  | AdminHealerPayoutListResponse
  | { success: true; payout: AdminHealerPayoutBatchDetail }
  | { error: string };

function getErrorStatus(error: Error): number {
  if (error.message === 'Supabase request timed out.') {
    return 504;
  }

  if (error.message.includes('eligible captured payments')) {
    return 409;
  }

  if (
    error.message === 'doctor_user_id is required.' ||
    error.message === 'Healer bank account details are required before creating a payout.' ||
    error.message === 'Date filters must be valid ISO date strings.'
  ) {
    return 400;
  }

  return 500;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealerPayoutsResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const params = normalizeAdminHealerPayoutListParams(request.nextUrl.searchParams);
    const payouts = await listAdminHealerPayouts(params);

    return NextResponse.json(payouts, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin doctor payouts:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    const message = error instanceof Error ? error.message : 'Internal server error.';

    return NextResponse.json(
      { error: message },
      { status: error instanceof Error ? getErrorStatus(error) : 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<HealerPayoutsResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  let input: ReturnType<typeof normalizeAdminHealerPayoutCreateInput>;

  try {
    input = normalizeAdminHealerPayoutCreateInput(body);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Invalid request body.' },
      { status: 400 }
    );
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const payout = await createAdminHealerPayoutBatch({
      adminUserId: adminUser.id,
      doctorUserId: input.doctorUserId,
      from: input.from,
      to: input.to,
      paymentIds: input.paymentIds,
      adminNotes: input.adminNotes,
    });

    return NextResponse.json({ success: true, payout }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating admin doctor payout:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    const message = error instanceof Error ? error.message : 'Internal server error.';

    return NextResponse.json(
      {
        error:
          message === 'Supabase request timed out.'
            ? 'Timed out while creating the doctor payout.'
            : message,
      },
      { status: error instanceof Error ? getErrorStatus(error) : 500 }
    );
  }
}
