import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  DonationServiceError,
  resolveBankDonation,
} from '@/src/shared/lib/donationsServer';

type RouteContext = {
  params: Promise<{ donationId: string }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { donationId } = await context.params;
  let body: {
    action?: unknown;
    reference?: unknown;
    reason?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (body.action !== 'confirm' && body.action !== 'reject') {
    return NextResponse.json(
      { error: 'action must be confirm or reject.' },
      { status: 400 },
    );
  }

  try {
    const admin = await requireAdminUserFromRequest(request);
    const donation = await resolveBankDonation({
      action: body.action,
      adminUserId: admin.id,
      donationId: donationId.trim(),
      reference:
        typeof body.reference === 'string' && body.reference.trim()
          ? body.reference.trim()
          : null,
      reason:
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim()
          : null,
    });

    return NextResponse.json({ success: true, donation }, { status: 200 });
  } catch (error) {
    console.error('Failed to resolve bank donation:', error);

    if (error instanceof AdminAuthError || error instanceof DonationServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { error: 'Unable to resolve the bank donation.' },
      { status: 500 },
    );
  }
}
