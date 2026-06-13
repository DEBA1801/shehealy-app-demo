import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  createHealerBankAccount,
  deleteHealerBankAccount,
  listHealerBankAccounts,
  setPrimaryHealerBankAccount,
  updateHealerBankAccount,
  type HealerBankAccountsResponse,
} from '@/src/features/healer/lib/healerPayments';

type HealerBankAccountsApiResponse = HealerBankAccountsResponse | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealerBankAccountsApiResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const bankAccounts = await listHealerBankAccounts(user.id);

    return NextResponse.json(bankAccounts, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading healer bank accounts:', error);

    if (error instanceof HealerAuthError) {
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
): Promise<NextResponse<HealerBankAccountsApiResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const existing = await listHealerBankAccounts(user.id);

    await createHealerBankAccount({
      healerUserId: user.id,
      input: body,
      makePrimary: existing.accounts.length === 0,
    });

    return NextResponse.json(await listHealerBankAccounts(user.id), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while creating healer bank account:', error);

    if (error instanceof HealerAuthError) {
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
): Promise<NextResponse<HealerBankAccountsApiResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const accountId = typeof body.account_id === 'string' ? body.account_id.trim() : '';

    if (!accountId) {
      return NextResponse.json({ error: 'account_id is required.' }, { status: 400 });
    }

    await updateHealerBankAccount({
      healerUserId: user.id,
      accountId,
      input: body,
    });

    return NextResponse.json(await listHealerBankAccounts(user.id), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating healer bank account:', error);

    if (error instanceof HealerAuthError) {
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
): Promise<NextResponse<HealerBankAccountsApiResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const accountId = typeof body.account_id === 'string' ? body.account_id.trim() : '';

    if (!accountId) {
      return NextResponse.json({ error: 'account_id is required.' }, { status: 400 });
    }

    await setPrimaryHealerBankAccount({
      healerUserId: user.id,
      accountId,
    });

    return NextResponse.json(await listHealerBankAccounts(user.id), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while setting primary healer bank account:', error);

    if (error instanceof HealerAuthError) {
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
): Promise<NextResponse<HealerBankAccountsApiResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const accountId = request.nextUrl.searchParams.get('accountId')?.trim() ?? '';
    const replacementPrimaryAccountId =
      request.nextUrl.searchParams.get('replacementPrimaryAccountId')?.trim() ?? '';

    if (!accountId) {
      return NextResponse.json({ error: 'accountId is required.' }, { status: 400 });
    }

    await deleteHealerBankAccount({
      healerUserId: user.id,
      accountId,
      replacementPrimaryAccountId: replacementPrimaryAccountId || null,
    });

    return NextResponse.json(await listHealerBankAccounts(user.id), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while deleting healer bank account:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 400 }
    );
  }
}
