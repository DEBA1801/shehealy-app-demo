import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';

type AdminMeResponse =
  | {
      authenticated: true;
      user: {
        id: string;
        email: string | null;
      };
    }
  | {
      authenticated: false;
      error: string;
    };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminMeResponse>> {
  try {
    const user = await requireAdminUserFromRequest(request);

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: user.id,
          email: user.email ?? null,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AdminAuthError) {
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
