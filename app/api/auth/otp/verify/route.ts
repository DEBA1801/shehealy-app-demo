import { NextRequest, NextResponse } from 'next/server';

import { supabasePublicServer } from '@/lib/supabase-public-server';
import { supabaseServer } from '@/lib/supabase-server';
import {
  normalizeOtpOptionalContacts,
  resolveOtpAuthenticatedDestination,
  resolveOtpVerificationTarget,
} from '@/src/shared/lib/authOtpFlow';
import {
  normalizeOtpPhoneNumber,
  type AuthOtpChannel,
  type AuthOtpMode,
  type AuthOtpRole,
} from '@/src/shared/lib/authOtp';
import {
  syncAuthUserPhoneNumber,
  syncAuthUserRole,
} from '@/src/shared/lib/authOtpServer';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';

type AuthOtpVerifyBody = {
  role?: unknown;
  mode?: unknown;
  identifier?: unknown;
  channel?: unknown;
  code?: unknown;
  next_path?: unknown;
  full_name?: unknown;
  email?: unknown;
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
  return value === 'healie' || value === 'healie' || value === 'healer';
}

function isOtpMode(value: unknown): value is AuthOtpMode {
  return value === 'signin' || value === 'signup';
}

function isOtpChannel(value: unknown): value is AuthOtpChannel {
  return value === 'email' || value === 'sms';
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

  const role = isOtpRole(body.role)
    ? body.role === 'healie'
      ? 'healie'
      : body.role
    : null;
  const mode = isOtpMode(body.mode) ? body.mode : null;
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const channel = isOtpChannel(body.channel) ? body.channel : null;
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const nextPath = normalizeNextPath(body.next_path);
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const optionalContacts = normalizeOtpOptionalContacts({
    email: typeof body.email === 'string' ? body.email : null,
    phoneNumber: typeof body.phone_number === 'string' ? body.phone_number : null,
  });

  if (!role || !mode || !channel || !identifier || !code) {
    return NextResponse.json(
      { error: 'role, mode, identifier, channel, and code are required.' },
      { status: 400 }
    );
  }

  if (mode === 'signup' && !optionalContacts.email) {
    return NextResponse.json({ error: 'email is required for signup.' }, { status: 400 });
  }

  if (mode === 'signup' && !optionalContacts.phoneNumber) {
    return NextResponse.json({ error: 'phone_number is required for signup.' }, { status: 400 });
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
        identifier,
        policy: RATE_LIMIT_POLICIES.otpVerifyIdentifier,
      }),
    ]);

    const targetValue = await resolveOtpVerificationTarget({
      role,
      mode,
      identifier,
      channel,
      email: optionalContacts.email,
      phoneNumber: optionalContacts.phoneNumber,
    });

    const { data, error } =
      channel === 'email'
        ? await supabasePublicServer.auth.verifyOtp({
            email: targetValue,
            token: code,
            type: mode === 'signup' ? 'signup' : 'email',
          })
        : await supabasePublicServer.auth.verifyOtp({
            phone: targetValue,
            token: code,
            type: 'sms',
          });

    if (error) {
      throw new Error(error.message || 'Unable to verify the code.');
    }

    if (!data.session?.access_token || !data.session?.refresh_token || !data.user) {
      throw new Error('Unable to start your session. Please request a new code.');
    }

    if (mode === 'signup') {
      const existingMetadata =
        data.user.user_metadata && typeof data.user.user_metadata === 'object'
          ? (data.user.user_metadata as Record<string, unknown>)
          : {};
      const verifiedPhoneNumber =
        channel === 'sms' ? normalizeOtpPhoneNumber(targetValue) : null;
      const verifiedEmail = channel === 'email' ? targetValue : optionalContacts.email;

      const { error: metadataError } = await supabaseServer.auth.admin.updateUserById(
        data.user.id,
        {
          email: verifiedEmail ?? undefined,
          user_metadata: {
            ...existingMetadata,
            full_name:
              fullName ||
              (typeof existingMetadata.full_name === 'string'
                ? existingMetadata.full_name
                : null),
            role,
            pending_email:
              optionalContacts.email ??
              (channel === 'email'
                ? targetValue
                : typeof existingMetadata.pending_email === 'string'
                  ? existingMetadata.pending_email
                  : null),
            pending_phone_number:
              optionalContacts.phoneNumber ??
              verifiedPhoneNumber ??
              (typeof existingMetadata.pending_phone_number === 'string'
                ? existingMetadata.pending_phone_number
                : null),
          },
        }
      );

      if (metadataError) {
        throw new Error(metadataError.message || 'Failed to save your account details.');
      }

      await syncAuthUserPhoneNumber({
        userId: data.user.id,
        phoneNumber: optionalContacts.phoneNumber ?? verifiedPhoneNumber,
      });
    } else {
      await syncAuthUserRole({
        userId: data.user.id,
        role,
        fullName:
          typeof data.user.user_metadata?.full_name === 'string'
            ? data.user.user_metadata.full_name
            : null,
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

    // The client will call supabase.auth.setSession(...) with these returned tokens.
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
        error:
          error instanceof Error ? error.message : 'Unable to verify the code.',
      },
      { status: 400 }
    );
  }
}
