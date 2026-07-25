import { NextRequest, NextResponse } from 'next/server';

import { supabasePublicServer } from '@/lib/supabase-public-server';
import { supabaseServer } from '@/lib/supabase-server';
import { getOtpVerificationMonitoringRouteKey } from '@/src/shared/lib/authMonitoring';
import { getCustomerSafeOtpError } from '@/src/shared/lib/customerSafeErrors';
import {
  normalizeOtpOptionalContacts,
  resolveOtpAuthenticatedDestination,
  resolveOtpVerificationTarget,
} from '@/src/shared/lib/authOtpFlow';
import {
  normalizeOtpEmail,
  type AuthOtpMode,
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
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';

type AuthOtpVerifyBody = {
  role?: unknown;
  mode?: unknown;
  identifier?: unknown;
  code?: unknown;
  next_path?: unknown;
  full_name?: unknown;
  phone_number?: unknown;
};

type AuthOtpVerifyResponse =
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

function isOtpMode(value: unknown): value is AuthOtpMode {
  return value === 'signin' || value === 'signup';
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

async function handleOtpVerify(
  request: NextRequest
): Promise<NextResponse<AuthOtpVerifyResponse>> {
  let body: AuthOtpVerifyBody;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as AuthOtpVerifyBody;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const role = isOtpRole(body.role) ? body.role : null;
  const mode = isOtpMode(body.mode) ? body.mode : null;
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const normalizedEmail = normalizeOtpEmail(identifier);
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const nextPath = normalizeNextPath(body.next_path);
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const optionalContacts = normalizeOtpOptionalContacts({
    email: identifier,
    phoneNumber: typeof body.phone_number === 'string' ? body.phone_number : null,
  });

  if (!role || !mode || !normalizedEmail || !code) {
    return NextResponse.json(
      { error: 'role, mode, email, and code are required.' },
      { status: 400 }
    );
  }

  try {
    await Promise.all([
      enforceRateLimit({
        routeKey: 'otp:verify:ip',
        identifier: getRequestIp(request),
        policy: RATE_LIMIT_POLICIES.otpVerifyIp,
      }),
      enforceRateLimit({
        routeKey: 'otp:verify:identifier',
        identifier: normalizedEmail,
        policy: RATE_LIMIT_POLICIES.otpVerifyIdentifier,
      }),
    ]);

    const targetEmail = await resolveOtpVerificationTarget({
      role,
      mode,
      identifier: normalizedEmail,
      phoneNumber: optionalContacts.phoneNumber,
    });
    const { data, error } = await supabasePublicServer.auth.verifyOtp({
      email: normalizedEmail,
      token: code,
      type: mode === 'signup' ? 'signup' : 'email',
    });

    if (error) {
      return NextResponse.json(
        { error: getCustomerSafeOtpError(error) },
        { status: 400 }
      );
    }

    if (!data.session?.access_token || !data.session?.refresh_token || !data.user) {
      throw new Error('Unable to start your session. Please request a new code.');
    }

    if (mode === 'signup') {
      const existingMetadata =
        data.user.user_metadata && typeof data.user.user_metadata === 'object'
          ? (data.user.user_metadata as Record<string, unknown>)
          : {};
      const { error: metadataError } = await supabaseServer.auth.admin.updateUserById(
        data.user.id,
        {
          email: targetEmail,
          user_metadata: {
            ...existingMetadata,
            full_name:
              fullName ||
              (typeof existingMetadata.full_name === 'string'
                ? existingMetadata.full_name
                : null),
            role,
            pending_email: targetEmail,
            pending_phone_number:
              optionalContacts.phoneNumber ??
              (typeof existingMetadata.pending_phone_number === 'string'
                ? existingMetadata.pending_phone_number
                : null),
          },
        }
      );

      if (metadataError) {
        throw new Error(metadataError.message || 'Failed to save your account details.');
      }
    } else {
      await syncAuthUserRole({
        userId: data.user.id,
        role,
        fullName:
          typeof data.user.user_metadata?.full_name === 'string'
            ? data.user.user_metadata.full_name
            : null,
        currentUserMetadata: data.user.user_metadata,
      });
    }

    const destination =
      mode === 'signup'
        ? role === 'healer'
          ? nextPath
            ? `/healer/onboarding?next=${encodeURIComponent(nextPath)}`
            : '/healer/onboarding'
          : nextPath
            ? `/healie/onboarding?next=${encodeURIComponent(nextPath)}`
            : '/healie/onboarding'
        : await resolveOtpAuthenticatedDestination({
            user: data.user,
            role,
            nextPath,
          });

    return NextResponse.json(
      {
        success: true,
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        destination,
      },
      { status: 200 }
    );
  } catch (error) {
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse as NextResponse<AuthOtpVerifyResponse>;
    }

    return NextResponse.json(
      {
        error: getCustomerSafeOtpError(error),
      },
      { status: 400 }
    );
  }
}

function monitorOtpVerify(routeKey: ReturnType<typeof getOtpVerificationMonitoringRouteKey>) {
  return withRouteMonitoring(
    {
      routeKey,
      sampleRate: 1,
      slowThresholdMs: 2500,
    },
    handleOtpVerify
  );
}

const monitoredOtpVerifications = {
  auth_signup: monitorOtpVerify('auth_signup'),
  auth_signin: monitorOtpVerify('auth_signin'),
  healie_signin: monitorOtpVerify('healie_signin'),
  healer_signin: monitorOtpVerify('healer_signin'),
};

export async function POST(
  request: NextRequest
): Promise<NextResponse<AuthOtpVerifyResponse>> {
  let body: AuthOtpVerifyBody | null = null;

  try {
    body = (await request.clone().json()) as AuthOtpVerifyBody;
  } catch {
    body = null;
  }

  const routeKey = getOtpVerificationMonitoringRouteKey({
    mode: body?.mode,
    role: body?.role,
  });
  return monitoredOtpVerifications[routeKey](request);
}
