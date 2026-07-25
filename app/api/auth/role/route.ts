import { NextRequest, NextResponse } from 'next/server';

import { supabaseServer } from '@/lib/supabase-server';
import { syncAuthUserRole } from '@/src/shared/lib/authOtpServer';
import type { AuthOtpRole } from '@/src/shared/lib/authOtp';
import { SESSION_EXPIRED_MESSAGE } from '@/src/shared/lib/customerSafeErrors';

type AuthRoleRequestBody = {
  role?: unknown;
};

type AuthRoleResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

function getBearerToken(request: NextRequest): string | null {
  const authorizationHeader = request.headers.get('authorization');

  if (!authorizationHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function isAuthRole(value: unknown): value is AuthOtpRole {
  return value === 'healie' || value === 'healer';
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<AuthRoleResponse>> {
  let body: AuthRoleRequestBody;

  try {
    body = (await request.json()) as AuthRoleRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!isAuthRole(body.role)) {
    return NextResponse.json({ error: 'role is required.' }, { status: 400 });
  }

  const accessToken = getBearerToken(request);

  if (!accessToken) {
    return NextResponse.json(
      { error: 'Please sign in to continue.' },
      { status: 401 }
    );
  }

  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    return NextResponse.json(
      { error: SESSION_EXPIRED_MESSAGE },
      { status: 401 }
    );
  }

  try {
    await syncAuthUserRole({
      userId: data.user.id,
      role: body.role,
      fullName:
        typeof data.user.user_metadata?.full_name === 'string'
          ? data.user.user_metadata.full_name
          : null,
      currentUserMetadata: data.user.user_metadata,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (caughtError) {
    return NextResponse.json(
      {
        error:
          caughtError instanceof Error
            ? caughtError.message
            : 'Failed to update the auth role.',
      },
      { status: 500 }
    );
  }
}
