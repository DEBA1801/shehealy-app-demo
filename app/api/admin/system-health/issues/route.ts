import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  getAdminSystemHealthIssuesPage,
  type PaginatedSystemHealthIssueResponse,
} from '@/src/features/admin/lib/dashboard';

type AdminSystemHealthIssuesApiResponse =
  | PaginatedSystemHealthIssueResponse
  | { error: string };

function parsePageParam(value: string | null): number {
  const parsedValue = Number.parseInt(value ?? '1', 10);

  if (!Number.isFinite(parsedValue) || parsedValue < 1) {
    return 1;
  }

  return parsedValue;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminSystemHealthIssuesApiResponse>> {
  try {
    await requireAdminUserFromRequest(request);

    const page = parsePageParam(request.nextUrl.searchParams.get('page'));
    const issues = await getAdminSystemHealthIssuesPage({ page, limit: 20 });

    return NextResponse.json(issues, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin system health issues:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while loading system health issues.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
