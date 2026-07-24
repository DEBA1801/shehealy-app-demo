import { NextRequest, NextResponse } from 'next/server';

import { supabasePublicServer } from '@/lib/supabase-public-server';
import { isAdminUser } from '@/src/features/admin/lib/adminAuth';
import { normalizeOtpEmail } from '@/src/shared/lib/authOtp';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';

type AdminSigninBody = {
  email?: unknown;
  password?: unknown;
};

type AdminSigninResponse =
  | {
      success: true;
      access_token: string;
      refresh_token: string;
    }
  | { error: string };

async function handleAdminSignin(
  request: NextRequest
): Promise<NextResponse<AdminSigninResponse>> {
  let body: AdminSigninBody;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as AdminSigninBody;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const email = normalizeOtpEmail(
    typeof body.email === 'string' ? body.email : ''
  );
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return NextResponse.json(
      { error: 'Email and password are required.' },
      { status: 400 }
    );
  }

  try {
    await Promise.all([
      enforceRateLimit({
        routeKey: 'admin:signin:ip',
        identifier: getRequestIp(request),
        policy: RATE_LIMIT_POLICIES.otpVerifyIp,
      }),
      enforceRateLimit({
        routeKey: 'admin:signin:identifier',
        identifier: email,
        policy: RATE_LIMIT_POLICIES.otpVerifyIdentifier,
      }),
    ]);

    const { data, error } = await supabasePublicServer.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session || !data.user) {
      return NextResponse.json(
        { error: error?.message || 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (!isAdminUser(data.user)) {
      return NextResponse.json(
        { error: 'This account does not have admin access.' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      },
      { status: 200 }
    );
  } catch (error) {
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse as NextResponse<AdminSigninResponse>;
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Unable to sign in.',
      },
      { status: 500 }
    );
  }
}

export const POST = withRouteMonitoring(
  {
    routeKey: 'admin_signin',
    sampleRate: 1,
    slowThresholdMs: 2500,
  },
  handleAdminSignin
);
