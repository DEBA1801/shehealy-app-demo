import { randomUUID } from 'node:crypto';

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

const COUNTRY_CODES = new Set([
  '+91',
  '+1',
  '+44',
  '+61',
  '+65',
  '+971',
  '+49',
  '+41',
  '+33',
]);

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

function normalizePhoneNumber(value: string): string {
  return value.replace(/[^\d\s-]/g, '').replace(/\s+/g, ' ').trim();
}

function getValidationError(body: ContactRequestBody): string | null {
  const name = normalizeText(body.name);
  const email = normalizeText(body.email).toLowerCase();
  const countryCode = normalizeText(body.country_code) || '+91';
  const phoneNumber = normalizePhoneNumber(normalizeText(body.phone_number));
  const phoneDigits = phoneNumber.replace(/\D/g, '');
  const subject = normalizeText(body.subject);
  const remarks = normalizeText(body.remarks);

  if (name.length < 2 || name.length > 120) {
    return 'Please enter your name.';
  }

  if (!isValidEmail(email) || email.length > 160) {
    return 'Please enter a valid email address.';
  }

  if (!COUNTRY_CODES.has(countryCode)) {
    return 'Please select a valid country code.';
  }

  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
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
  const countryCode = normalizeText(body.country_code) || '+91';
  const phoneNumber = normalizePhoneNumber(normalizeText(body.phone_number));
  const subject = normalizeText(body.subject);
  const remarks = normalizeText(body.remarks);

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
