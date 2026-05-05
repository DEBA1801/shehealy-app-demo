import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  getDoctorBankAccount,
  saveDoctorBankAccount,
  type DoctorBankAccountSummary,
} from '@/src/features/doctor/lib/doctorPayments';

type DoctorBankAccountApiResponse = DoctorBankAccountSummary | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorBankAccountApiResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const bankAccount = await getDoctorBankAccount(user.id);

    return NextResponse.json(bankAccount, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading doctor bank account:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading doctor bank account.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest
): Promise<NextResponse<DoctorBankAccountApiResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const bankAccount = await saveDoctorBankAccount({
      doctorUserId: user.id,
      input: body,
    });

    return NextResponse.json(bankAccount, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while saving doctor bank account:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 400 }
    );
  }
}
