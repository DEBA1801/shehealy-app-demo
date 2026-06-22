import { NextRequest, NextResponse } from 'next/server';

import { supabasePublicServer } from '@/lib/supabase-public-server';
import {
  ensureOtpSignupIsAllowed,
  normalizeOtpOptionalContacts,
  prepareOtpRequest,
} from '@/src/shared/lib/authOtpFlow';
import {
  maskOtpDestination,
  type AuthOtpChannel,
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
  channel?: unknown;
  full_name?: unknown;
  email?: unknown;
  phone_number?: unknown;
};

type AuthOtpRequestResponse =
  | {
      success: true;
      otp_sent: boolean;
      available_channels: AuthOtpChannel[];
      selected_channel: AuthOtpChannel | null;
      masked_destination: string | null;
      normalized_identifier: string;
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

  const role = isOtpRole(body.role)
    ? body.role === 'healie'
      ? 'healie'
      : body.role
    : null;
  const mode = isOtpMode(body.mode) ? body.mode : null;
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const channel = isOtpChannel(body.channel) ? body.channel : null;
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const optionalContacts = normalizeOtpOptionalContacts({
    email: typeof body.email === 'string' ? body.email : null,
    phoneNumber: typeof body.phone_number === 'string' ? body.phone_number : null,
  });

  if (!role) {
    return NextResponse.json({ error: 'A valid user role is required.' }, { status: 400 });
  }

  if (!mode) {
    return NextResponse.json({ error: 'A valid authentication mode is required.' }, { status: 400 });
  }

  if (!identifier) {
    return NextResponse.json({ error: 'Please enter your email address or phone number.' }, { status: 400 });
  }

  if (mode === 'signup' && !fullName) {
    return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
  }

  if (mode === 'signup' && !optionalContacts.email) {
    return NextResponse.json({ error: 'Please enter your email address to sign up.' }, { status: 400 });
  }

  if (mode === 'signup' && !optionalContacts.phoneNumber) {
    return NextResponse.json({ error: 'Please enter your phone number to sign up.' }, { status: 400 });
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
        identifier,
        policy: RATE_LIMIT_POLICIES.otpRequestIdentifier,
      }),
    ]);

    if (mode === 'signup') {
      await ensureOtpSignupIsAllowed({
        role,
        identifier,
        email: optionalContacts.email,
        phoneNumber: optionalContacts.phoneNumber,
      });
    }

    const preparation = await prepareOtpRequest({
      role,
      mode,
      identifier,
      email: optionalContacts.email,
      phoneNumber: optionalContacts.phoneNumber,
    });
    const autoSelectedSignInChannel =
      mode === 'signin'
        ? preparation.identifierType === 'email'
          ? preparation.availableChannels.includes('email')
            ? 'email'
            : null
          : preparation.identifierType === 'phone'
            ? preparation.availableChannels.includes('sms')
              ? 'sms'
              : null
            : null
        : null;
    const selectedChannel =
      channel && preparation.availableChannels.includes(channel)
        ? channel
        : autoSelectedSignInChannel
          ? autoSelectedSignInChannel
        : mode === 'signup' && optionalContacts.phoneNumber
          ? preparation.availableChannels.includes('sms')
            ? 'sms'
            : preparation.availableChannels[0]
        : preparation.availableChannels.length === 1
          ? preparation.availableChannels[0]
          : null;

    if (!selectedChannel) {
      return NextResponse.json(
        {
          success: true,
          otp_sent: false,
          available_channels: preparation.availableChannels,
          selected_channel: null,
          masked_destination: null,
          normalized_identifier: preparation.normalizedIdentifier,
        },
        { status: 200 }
      );
    }

    const targetValue = preparation.targetValueByChannel[selectedChannel];

    if (!targetValue) {
      return NextResponse.json(
        {
          error:
            selectedChannel === 'sms'
              ? 'SMS verification is currently not available for this account.'
              : 'Email verification is currently not available for this account.',
        },
        { status: 400 }
      );
    }

    const signupMetadata =
      mode === 'signup'
        ? {
            full_name: fullName,
            role,
            pending_email:
              optionalContacts.email ??
              (selectedChannel === 'email' ? targetValue : null),
            pending_phone_number:
              optionalContacts.phoneNumber ??
              (selectedChannel === 'sms' ? targetValue : null),
          }
        : undefined;

    const { error } =
      selectedChannel === 'email'
        ? await supabasePublicServer.auth.signInWithOtp({
            email: targetValue,
            options: {
              shouldCreateUser: mode === 'signup',
              data: signupMetadata,
            },
          })
        : await supabasePublicServer.auth.signInWithOtp({
            phone: targetValue,
            options: {
              shouldCreateUser: mode === 'signup',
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
        available_channels: preparation.availableChannels,
        selected_channel: selectedChannel,
        masked_destination: maskOtpDestination(selectedChannel, targetValue),
        normalized_identifier: preparation.normalizedIdentifier,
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
