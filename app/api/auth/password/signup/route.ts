import { NextRequest, NextResponse } from 'next/server';

import { supabasePublicServer } from '@/lib/supabase-public-server';
import { supabaseServer } from '@/lib/supabase-server';
import {
  ensureOtpSignupIsAllowed,
  normalizeOtpOptionalContacts,
} from '@/src/shared/lib/authOtpFlow';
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

type AuthPasswordSignupBody = {
  role?: unknown;
  email?: unknown;
  password?: unknown;
  full_name?: unknown;
  phone_number?: unknown;
  next_path?: unknown;
};

type AuthPasswordSignupResponse =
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
): Promise<NextResponse<AuthPasswordSignupResponse>> {
  let body: AuthPasswordSignupBody;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as AuthPasswordSignupBody;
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
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const nextPath = normalizeNextPath(body.next_path);
  const optionalContacts = normalizeOtpOptionalContacts({
    email,
    phoneNumber: typeof body.phone_number === 'string' ? body.phone_number : null,
  });

  if (!role || !normalizedEmail || !password || !fullName) {
    return NextResponse.json(
      { error: 'role, email, password, and full_name are required.' },
      { status: 400 }
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: 'Password must be at least 6 characters long.' },
      { status: 400 }
    );
  }

  try {
    await Promise.all([
      enforceRateLimit({
        routeKey: 'password:signup:ip',
        identifier: getRequestIp(request),
        policy: RATE_LIMIT_POLICIES.otpVerifyIp,
      }),
      enforceRateLimit({
        routeKey: 'password:signup:identifier',
        identifier: normalizedEmail,
        policy: RATE_LIMIT_POLICIES.otpVerifyIdentifier,
      }),
    ]);

    await ensureOtpSignupIsAllowed({
      role,
      identifier: normalizedEmail,
    });

    const { data: userData, error: createError } = await supabaseServer.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role,
        pending_email: normalizedEmail,
        pending_phone_number: optionalContacts.phoneNumber,
      },
    });

    if (createError || !userData.user) {
      throw new Error(createError?.message || 'Failed to create user account.');
    }

    const { data: sessionData, error: signInError } = await supabasePublicServer.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (signInError || !sessionData.session || !sessionData.user) {
      throw new Error(signInError?.message || 'Failed to start user session.');
    }

    const destination =
      role === 'healer'
        ? nextPath
          ? `/healer/onboarding?next=${encodeURIComponent(nextPath)}`
          : '/healer/onboarding'
        : nextPath
          ? `/healie/onboarding?next=${encodeURIComponent(nextPath)}`
          : '/healie/onboarding';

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
      return rateLimitResponse as NextResponse<AuthPasswordSignupResponse>;
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to sign up.',
      },
      { status: 400 }
    );
  }
}
