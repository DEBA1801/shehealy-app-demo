import { NextRequest, NextResponse } from 'next/server';

import { supabasePublicServer } from '@/lib/supabase-public-server';
import { lookupOtpAccountsByIdentifier } from '@/src/shared/lib/authOtpServer';
import {
  normalizeOtpEmail,
  type AuthOtpRole,
} from '@/src/shared/lib/authOtp';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';

type AuthPasswordResetRequestBody = {
  role?: unknown;
  email?: unknown;
};

type AuthPasswordResetRequestResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

function isOtpRole(value: unknown): value is AuthOtpRole {
  return value === 'healie' || value === 'healer';
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<AuthPasswordResetRequestResponse>> {
  let body: AuthPasswordResetRequestBody;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as AuthPasswordResetRequestBody;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const role = isOtpRole(body.role) ? body.role : null;
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const normalizedEmail = normalizeOtpEmail(email);

  if (!role || !normalizedEmail) {
    return NextResponse.json(
      { error: 'role and email are required.' },
      { status: 400 }
    );
  }

  try {
    await Promise.all([
      enforceRateLimit({
        routeKey: 'password:reset-request:ip',
        identifier: getRequestIp(request),
        policy: RATE_LIMIT_POLICIES.otpVerifyIp,
      }),
      enforceRateLimit({
        routeKey: 'password:reset-request:identifier',
        identifier: normalizedEmail,
        policy: RATE_LIMIT_POLICIES.otpVerifyIdentifier,
      }),
    ]);

    const existingAccounts = await lookupOtpAccountsByIdentifier({
      role,
      identifier: normalizedEmail,
    });

    if (existingAccounts.length === 0) {
      return NextResponse.json(
        {
          error:
            role === 'healer'
              ? "We couldn't find a healer account matching that email address."
              : "We couldn't find a Healie account matching that email address.",
        },
        { status: 400 }
      );
    }

    const redirectTo = `${request.nextUrl.origin}/auth/reset-password`;

    const { error: resetError } = await supabasePublicServer.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo,
    });

    if (resetError) {
      throw new Error(resetError.message || 'Failed to send the reset link.');
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse as NextResponse<AuthPasswordResetRequestResponse>;
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to request password reset.',
      },
      { status: 400 }
    );
  }
}
