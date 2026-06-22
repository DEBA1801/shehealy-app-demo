import { NextRequest, NextResponse } from 'next/server';

import { DonationValidationError } from '@/src/shared/lib/donations';
import {
  DonationServiceError,
  createDonation,
  listPublicDonations,
} from '@/src/shared/lib/donationsServer';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';

export async function GET() {
  try {
    const donations = await listPublicDonations();
    return NextResponse.json({ success: true, donations }, { status: 200 });
  } catch (error) {
    console.error('Error fetching donations:', error);
    return NextResponse.json({ error: 'Failed to fetch donations.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as Record<string, unknown>;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    await enforceRateLimit({
      routeKey: 'donation:create:ip',
      identifier: getRequestIp(request),
      policy: RATE_LIMIT_POLICIES.donationIp,
    });

    if (typeof body.email === 'string' && body.email.trim()) {
      await enforceRateLimit({
        routeKey: 'donation:create:email',
        identifier: body.email,
        policy: RATE_LIMIT_POLICIES.donationEmail,
      });
    }

    const result = await createDonation(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Error creating donation:', error);
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    if (error instanceof DonationValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (error instanceof DonationServiceError) {
      return NextResponse.json(
        {
          error:
            error.statusCode >= 500
              ? 'Unable to process the donation right now.'
              : error.message,
        },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { error: 'Unable to process the donation right now.' },
      { status: 500 },
    );
  }
}
