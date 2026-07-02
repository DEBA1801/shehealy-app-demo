import { NextRequest, NextResponse } from 'next/server';

import { supabasePublicServer } from '@/lib/supabase-public-server';
import {
  resolveOtpAuthenticatedDestination,
  normalizeOtpOptionalContacts,
} from '@/src/shared/lib/authOtpFlow';
import {
  normalizeOtpEmail,
  type AuthOtpRole,
} from '@/src/shared/lib/authOtp';
import { syncAuthUserRole } from '@/src/shared/lib/authOtpServer';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';

type AuthPasswordSigninBody = {
  role?: unknown;
  email?: unknown;
  password?: unknown;
  next_path?: unknown;
};

type AuthPasswordSigninResponse =
  | {
      success: true;
      access_token: string;
      refresh_token: string;
      destination: string;
    }
  | {
      error: string;
    };

function isOtpRole(value: unknown): value is AuthOtpRole {
  return value === 'healie' || value === 'healer';
}

function normalizeNextPath(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();

  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return undefined;
  }

  return trimmed;
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<AuthPasswordSigninResponse>> {
  let body: AuthPasswordSigninBody;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as AuthPasswordSigninBody;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const role = isOtpRole(body.role) ? body.role : null;
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const normalizedEmail = normalizeOtpEmail(email);
  const password = typeof body.password === 'string' ? body.password : '';
  const nextPath = normalizeNextPath(body.next_path);

  if (!role || !normalizedEmail || !password) {
    return NextResponse.json(
      { error: 'role, email, and password are required.' },
      { status: 400 }
    );
  }

  try {
    await Promise.all([
      enforceRateLimit({
        routeKey: 'password:signin:ip',
        identifier: getRequestIp(request),
        policy: RATE_LIMIT_POLICIES.otpVerifyIp,
      }),
      enforceRateLimit({
        routeKey: 'password:signin:identifier',
        identifier: normalizedEmail,
        policy: RATE_LIMIT_POLICIES.otpVerifyIdentifier,
      }),
    ]);

    const { data: sessionData, error: signInError } = await supabasePublicServer.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (signInError || !sessionData.session || !sessionData.user) {
      throw new Error(signInError?.message || 'Invalid email or password.');
    }

    await syncAuthUserRole({
      userId: sessionData.user.id,
      role,
      fullName:
        typeof sessionData.user.user_metadata?.full_name === 'string'
          ? sessionData.user.user_metadata.full_name
          : null,
    });

    const destination = await resolveOtpAuthenticatedDestination({
      user: sessionData.user,
      role,
      nextPath,
    });

    return NextResponse.json(
      {
        success: true,
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
        destination,
      },
      { status: 200 }
    );
  } catch (error) {
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse as NextResponse<AuthPasswordSigninResponse>;
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to sign in.',
      },
      { status: 400 }
    );
  }
}
