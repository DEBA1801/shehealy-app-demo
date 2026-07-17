import { randomUUID } from 'node:crypto';

import { parsePhoneNumberFromString } from 'libphonenumber-js/min';
import { NextRequest, NextResponse } from 'next/server';

import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';
import { queueContactInquiryEmail } from '@/src/shared/lib/notifications';

const CONTACT_RECIPIENT_EMAIL = process.env.CONTACT_INQUIRY_TO_EMAIL || 'info@shehealy.com';

type ContactRequestBody = {
  name?: unknown;
  email?: unknown;
  country_code?: unknown;
  phone_number?: unknown;
  subject?: unknown;
  remarks?: unknown;
};

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseContactPhoneNumber(body: ContactRequestBody) {
  const phoneNumber = normalizeText(body.phone_number);

  if (!phoneNumber) {
    return undefined;
  }

  const suppliedCallingCode = normalizeText(body.country_code);
  const internationalNumber = phoneNumber.startsWith('+')
    ? phoneNumber
    : `${suppliedCallingCode || '+91'} ${phoneNumber}`;

  return parsePhoneNumberFromString(internationalNumber, { extract: false });
}

function getValidationError(body: ContactRequestBody): string | null {
  const name = normalizeText(body.name);
  const email = normalizeText(body.email).toLowerCase();
  const phoneNumber = parseContactPhoneNumber(body);
  const subject = normalizeText(body.subject);
  const remarks = normalizeText(body.remarks);

  if (name.length < 2 || name.length > 120) {
    return 'Please enter your name.';
  }

  if (!isValidEmail(email) || email.length > 160) {
    return 'Please enter a valid email address.';
  }

  if (!phoneNumber?.isPossible()) {
    return 'Please enter a valid phone number.';
  }

  if (subject.length < 3 || subject.length > 160) {
    return 'Please enter a subject.';
  }

  if (remarks.length < 10 || remarks.length > 4000) {
    return 'Please enter remarks between 10 and 4000 characters.';
  }

  return null;
}

export async function POST(request: NextRequest) {
  let body: ContactRequestBody;

  try {
    enforceRequestBodyLimit(request, 32_768);
    body = (await request.json()) as ContactRequestBody;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const validationError = getValidationError(body);

  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const name = normalizeText(body.name);
  const email = normalizeText(body.email).toLowerCase();
  const parsedPhoneNumber = parseContactPhoneNumber(body);
  const subject = normalizeText(body.subject);
  const remarks = normalizeText(body.remarks);

  if (!parsedPhoneNumber?.isPossible()) {
    return NextResponse.json(
      { error: 'Please enter a valid phone number.' },
      { status: 400 }
    );
  }

  const countryCode = `+${parsedPhoneNumber.countryCallingCode}`;
  const phoneNumber = parsedPhoneNumber.nationalNumber;

  try {
    await Promise.all([
      enforceRateLimit({
        routeKey: 'contact:ip',
        identifier: getRequestIp(request),
        policy: RATE_LIMIT_POLICIES.contactIp,
      }),
      enforceRateLimit({
        routeKey: 'contact:email',
        identifier: email,
        policy: RATE_LIMIT_POLICIES.contactEmail,
      }),
    ]);
  } catch (error) {
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    throw error;
  }

  try {
    const queued = await queueContactInquiryEmail({
      name,
      email,
      countryCode,
      phoneNumber,
      subject,
      remarks,
      submittedAt: new Date().toISOString(),
      toEmail: CONTACT_RECIPIENT_EMAIL,
      idempotencyKey: `contact_inquiry:${Date.now()}:${randomUUID()}`,
    });

    return NextResponse.json({
      success: true,
      queued: queued.queued || queued.duplicate,
    });
  } catch (error) {
    console.error('Failed to queue contact inquiry email.', error);
    return NextResponse.json(
      { error: 'Unable to send your message right now. Please try again later.' },
      { status: 500 }
    );
  }
}
