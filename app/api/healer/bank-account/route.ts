import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  getHealerBankAccount,
  saveHealerBankAccount,
  type HealerBankAccountSummary,
} from '@/src/features/healer/lib/healerPayments';

type HealerBankAccountApiResponse = HealerBankAccountSummary | { error: string };

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealerBankAccountApiResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const bankAccount = await getHealerBankAccount(user.id);

    return NextResponse.json(bankAccount, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading healer bank account:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading healer bank account.' },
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
): Promise<NextResponse<HealerBankAccountApiResponse>> {
  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const bankAccount = await saveHealerBankAccount({
      healerUserId: user.id,
      input: body,
    });

    return NextResponse.json(bankAccount, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while saving healer bank account:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 400 }
    );
  }
}
