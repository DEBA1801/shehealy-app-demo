import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  listAdminDoctorMonthlyEarnings,
  type AdminDoctorMonthlyEarningsResponse,
} from '@/src/features/admin/lib/adminDoctorPayouts';

type MonthlyPayoutsResponse = AdminDoctorMonthlyEarningsResponse | { error: string };

function normalizeOptionalIsoDate(value: string | null): string | null {
  const trimmed = value?.trim();

  if (!trimmed) {
    return null;
  }

  const timestamp = Date.parse(trimmed);

  if (!Number.isFinite(timestamp)) {
    throw new Error('Date filters must be valid ISO date strings.');
  }

  return new Date(timestamp).toISOString();
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<MonthlyPayoutsResponse>> {
  let from: string | null;
  let to: string | null;

  try {
    from = normalizeOptionalIsoDate(request.nextUrl.searchParams.get('from'));
    to = normalizeOptionalIsoDate(request.nextUrl.searchParams.get('to'));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Invalid date filters.' },
      { status: 400 }
    );
  }

  try {
    await requireAdminUserFromRequest(request);
    const monthly = await listAdminDoctorMonthlyEarnings({
      month: request.nextUrl.searchParams.get('month'),
      from,
      to,
    });

    return NextResponse.json(monthly, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading monthly doctor earnings:', error);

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
            ? 'Timed out while loading monthly doctor earnings.'
            : message,
      },
      { status: message === 'Supabase request timed out.' ? 504 : 500 }
    );
  }
}
