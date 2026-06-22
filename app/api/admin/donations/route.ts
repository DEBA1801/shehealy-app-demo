import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  DonationServiceError,
  listPendingBankDonations,
} from '@/src/shared/lib/donationsServer';

export async function GET(request: NextRequest) {
  try {
    await requireAdminUserFromRequest(request);
    const donations = await listPendingBankDonations();
    return NextResponse.json({ donations }, { status: 200 });
  } catch (error) {
    console.error('Failed to load pending bank donations:', error);

    if (error instanceof AdminAuthError || error instanceof DonationServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error instanceof AdminAuthError ? error.statusCode : error.statusCode },
      );
    }

    return NextResponse.json(
      { error: 'Unable to load pending bank donations.' },
      { status: 500 },
    );
  }
}
