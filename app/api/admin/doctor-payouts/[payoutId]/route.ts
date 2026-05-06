import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  getAdminDoctorPayoutBatchDetail,
  normalizeAdminDoctorPayoutMutationInput,
  updateAdminDoctorPayoutBatch,
  type AdminDoctorPayoutBatchDetail,
} from '@/src/features/admin/lib/adminDoctorPayouts';

type RouteContext = {
  params: Promise<{
    payoutId: string;
  }>;
};

type PayoutDetailResponse =
  | AdminDoctorPayoutBatchDetail
  | { success: true; payout: AdminDoctorPayoutBatchDetail }
  | { error: string };

function getErrorStatus(error: Error): number {
  if (error.message === 'Supabase request timed out.') {
    return 504;
  }

  if (
    error.message === 'Only pending transfer payout batches can be marked paid.' ||
    error.message === 'Only pending transfer or paid payout batches can be cancelled.'
  ) {
    return 409;
  }

  if (
    error.message === 'transfer_reference is required to mark a payout paid.' ||
    error.message === 'reason is required to cancel a payout.' ||
    error.message === 'action must be mark_paid or cancel.' ||
    error.message === 'paid_at is required.' ||
    error.message === 'Date filters must be valid ISO date strings.'
  ) {
    return 400;
  }

  return 500;
}

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<PayoutDetailResponse>> {
  const { payoutId } = await context.params;

  if (!payoutId?.trim()) {
    return NextResponse.json({ error: 'payoutId is required.' }, { status: 400 });
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const payout = await getAdminDoctorPayoutBatchDetail({
      adminUserId: adminUser.id,
      payoutId: payoutId.trim(),
    });

    return NextResponse.json(payout, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin doctor payout detail:', error);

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
            ? 'Timed out while loading the doctor payout.'
            : message,
      },
      { status: error instanceof Error ? getErrorStatus(error) : 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<PayoutDetailResponse>> {
  const { payoutId } = await context.params;

  if (!payoutId?.trim()) {
    return NextResponse.json({ error: 'payoutId is required.' }, { status: 400 });
  }

  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  let input: ReturnType<typeof normalizeAdminDoctorPayoutMutationInput>;

  try {
    input = normalizeAdminDoctorPayoutMutationInput(body);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Invalid request body.' },
      { status: 400 }
    );
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const payout = await updateAdminDoctorPayoutBatch({
      adminUserId: adminUser.id,
      payoutId: payoutId.trim(),
      input,
    });

    return NextResponse.json({ success: true, payout }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating admin doctor payout:', error);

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
            ? 'Timed out while updating the doctor payout.'
            : message,
      },
      { status: error instanceof Error ? getErrorStatus(error) : 500 }
    );
  }
}
