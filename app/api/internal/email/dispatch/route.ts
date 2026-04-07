import { NextRequest, NextResponse } from 'next/server';

import { getEmailDispatchSecret } from '@/src/shared/lib/notifications/config';
import { dispatchPendingEmailNotifications } from '@/src/shared/lib/notifications';

type DispatchEmailResponse =
  | {
      success: true;
      result: Awaited<ReturnType<typeof dispatchPendingEmailNotifications>>;
    }
  | {
      success: false;
      error: string;
    };

function isAuthorized(request: NextRequest): boolean {
  const secret = getEmailDispatchSecret();

  if (!secret) {
    return false;
  }

  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : null;

  return token === secret;
}

function parseBatchSize(request: NextRequest): number | undefined {
  const value = request.nextUrl.searchParams.get('batch');

  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<DispatchEmailResponse>> {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      {
        success: false,
        error: 'Unauthorized.',
      },
      { status: 401 }
    );
  }

  try {
    const result = await dispatchPendingEmailNotifications({
      batchSize: parseBatchSize(request),
    });

    return NextResponse.json(
      {
        success: true,
        result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while dispatching email notifications:', error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
