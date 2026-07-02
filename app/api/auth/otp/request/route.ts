import { NextRequest, NextResponse } from 'next/server';

import { supabasePublicServer } from '@/lib/supabase-public-server';
import {
  isHealerLoginOtpEmailDisabled,
  isHealerSignupOtpEmailDisabled,
} from '@/src/shared/lib/notifications/config';
import {
  ensureOtpSignupIsAllowed,
  normalizeOtpOptionalContacts,
  prepareOtpRequest,
} from '@/src/shared/lib/authOtpFlow';
import {
  maskOtpDestination,
  normalizeOtpEmail,
  type AuthOtpMode,
  type AuthOtpRole,
} from '@/src/shared/lib/authOtp';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';

type AuthOtpRequestBody = {
  role?: unknown;
  mode?: unknown;
  identifier?: unknown;
  full_name?: unknown;
  phone_number?: unknown;
};

type AuthOtpRequestResponse =
  | {
      success: true;
      otp_sent: boolean;
      masked_destination: string;
      normalized_identifier: string;
    }
  | {
      error: string;
    };

function isOtpRole(value: unknown): value is AuthOtpRole {
  return value === 'healie' || value === 'healer';
}

function isOtpMode(value: unknown): value is AuthOtpMode | 'auto' {
  return value === 'signin' || value === 'signup' || value === 'auto';
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<AuthOtpRequestResponse>> {
  let body: AuthOtpRequestBody;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as AuthOtpRequestBody;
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
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const optionalContacts = normalizeOtpOptionalContacts({
    email: identifier,
    phoneNumber: typeof body.phone_number === 'string' ? body.phone_number : null,
  });

  if (!role) {
    return NextResponse.json({ error: 'A valid user role is required.' }, { status: 400 });
  }

  if (!mode) {
    return NextResponse.json({ error: 'A valid authentication mode is required.' }, { status: 400 });
  }

  if (!normalizedEmail) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }

  let resolvedMode: AuthOtpMode;
  if (mode === 'auto') {
    const { lookupOtpAccountsByIdentifier } = await import('@/src/shared/lib/authOtpServer');
    const existingAccounts = await lookupOtpAccountsByIdentifier({
      role,
      identifier: normalizedEmail,
    });
    resolvedMode = existingAccounts.length > 0 ? 'signin' : 'signup';
  } else {
    resolvedMode = mode;
  }

  if (resolvedMode === 'signup' && !fullName) {
    return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
  }

  if (
    role === 'healer' &&
    resolvedMode === 'signup' &&
    isHealerSignupOtpEmailDisabled()
  ) {
    return NextResponse.json(
      {
        error:
          'Healer account creation emails are temporarily disabled. Please try again later.',
      },
      { status: 503 }
    );
  }

  if (
    role === 'healer' &&
    resolvedMode === 'signin' &&
    isHealerLoginOtpEmailDisabled()
  ) {
    return NextResponse.json(
      {
        error:
          'Healer login emails are temporarily disabled. Please try again later.',
      },
      { status: 503 }
    );
  }

  try {
    await Promise.all([
      enforceRateLimit({
        routeKey: 'otp:request:ip',
        identifier: getRequestIp(request),
        policy: RATE_LIMIT_POLICIES.otpRequestIp,
      }),
      enforceRateLimit({
        routeKey: 'otp:request:identifier',
        identifier: normalizedEmail,
        policy: RATE_LIMIT_POLICIES.otpRequestIdentifier,
      }),
    ]);

    if (resolvedMode === 'signup') {
      await ensureOtpSignupIsAllowed({
        role,
        identifier: normalizedEmail,
      });
    }

    const preparation = await prepareOtpRequest({
      role,
      mode: resolvedMode,
      identifier: normalizedEmail,
      phoneNumber: optionalContacts.phoneNumber,
    });
    const signupMetadata =
      resolvedMode === 'signup'
        ? {
            full_name: fullName,
            role,
            pending_email: normalizedEmail,
            pending_phone_number: optionalContacts.phoneNumber,
          }
        : undefined;
    const { error } = await supabasePublicServer.auth.signInWithOtp({
      email: normalizedEmail,
      options: {
        shouldCreateUser: resolvedMode === 'signup',
        data: signupMetadata,
      },
    });

    if (error) {
      throw new Error(error.message || 'Unable to send the verification code.');
    }

    return NextResponse.json(
      {
        success: true,
        otp_sent: true,
        masked_destination: maskOtpDestination(normalizedEmail),
        normalized_identifier: preparation.normalizedIdentifier,
        mode: resolvedMode,
      },
      { status: 200 }
    );
  } catch (error) {
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse as NextResponse<AuthOtpRequestResponse>;
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unable to send the verification code.',
      },
      { status: 400 }
    );
  }
}
