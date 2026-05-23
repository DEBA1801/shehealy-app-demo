import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  createDoctorBankAccount,
  deleteDoctorBankAccount,
  listDoctorBankAccounts,
  setPrimaryDoctorBankAccount,
  updateDoctorBankAccount,
  type DoctorBankAccountsResponse,
} from '@/src/features/doctor/lib/doctorPayments';

type DoctorBankAccountsApiResponse = DoctorBankAccountsResponse | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorBankAccountsApiResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const bankAccounts = await listDoctorBankAccounts(user.id);

    return NextResponse.json(bankAccounts, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading doctor bank accounts:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<DoctorBankAccountsApiResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const existing = await listDoctorBankAccounts(user.id);

    await createDoctorBankAccount({
      doctorUserId: user.id,
      input: body,
      makePrimary: existing.accounts.length === 0,
    });

    return NextResponse.json(await listDoctorBankAccounts(user.id), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while creating doctor bank account:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 400 }
    );
  }
}

export async function PUT(
  request: NextRequest
): Promise<NextResponse<DoctorBankAccountsApiResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const accountId = typeof body.account_id === 'string' ? body.account_id.trim() : '';

    if (!accountId) {
      return NextResponse.json({ error: 'account_id is required.' }, { status: 400 });
    }

    await updateDoctorBankAccount({
      doctorUserId: user.id,
      accountId,
      input: body,
    });

    return NextResponse.json(await listDoctorBankAccounts(user.id), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating doctor bank account:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 400 }
    );
  }
}

export async function PATCH(
  request: NextRequest
): Promise<NextResponse<DoctorBankAccountsApiResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const accountId = typeof body.account_id === 'string' ? body.account_id.trim() : '';

    if (!accountId) {
      return NextResponse.json({ error: 'account_id is required.' }, { status: 400 });
    }

    await setPrimaryDoctorBankAccount({
      doctorUserId: user.id,
      accountId,
    });

    return NextResponse.json(await listDoctorBankAccounts(user.id), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while setting primary doctor bank account:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest
): Promise<NextResponse<DoctorBankAccountsApiResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const accountId = request.nextUrl.searchParams.get('accountId')?.trim() ?? '';
    const replacementPrimaryAccountId =
      request.nextUrl.searchParams.get('replacementPrimaryAccountId')?.trim() ?? '';

    if (!accountId) {
      return NextResponse.json({ error: 'accountId is required.' }, { status: 400 });
    }

    await deleteDoctorBankAccount({
      doctorUserId: user.id,
      accountId,
      replacementPrimaryAccountId: replacementPrimaryAccountId || null,
    });

    return NextResponse.json(await listDoctorBankAccounts(user.id), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while deleting doctor bank account:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 400 }
    );
  }
}
