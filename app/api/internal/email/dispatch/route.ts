import { NextRequest, NextResponse } from 'next/server';

import { getCronSecret, getEmailDispatchSecret } from '@/src/shared/lib/notifications/config';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';
import { recordOperationalAlert } from '@/src/shared/lib/operationalAlerts';

export const dynamic = 'force-dynamic';

type DispatchEmailResponse =
  | {
      success: true;
      result: Awaited<
        ReturnType<
          typeof import('@/src/shared/lib/notifications').dispatchPendingEmailNotifications
        >
      >;
    }
  | {
      success: false;
      error: string;
    };

function getBearerToken(request: NextRequest): string | null {
  const authorization = request.headers.get('authorization');
  return authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : null;
}

function isAuthorized(request: NextRequest): boolean {
  const token = getBearerToken(request);
  const allowedSecrets = [getEmailDispatchSecret(), getCronSecret()].filter(
    (secret): secret is string => Boolean(secret)
  );

  return token !== null && allowedSecrets.includes(token);
}

function parseBatchSize(request: NextRequest): number | undefined {
  const value = request.nextUrl.searchParams.get('batch');

  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

async function dispatchEmailQueue(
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
    const { dispatchPendingEmailNotifications } = await import(
      '@/src/shared/lib/notifications'
    );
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
    void recordOperationalAlert({
      category: 'email_dispatch',
      fingerprint: 'dispatch_failure',
      message: 'Email notification dispatch failed.',
      severity: 'critical',
    });

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        {
          success: false,
          error: 'Timed out while dispatching email notifications.',
        },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}

export const GET = withRouteMonitoring(
  {
    routeKey: 'email_dispatch',
    slowThresholdMs: 4000,
  },
  async (request: NextRequest): Promise<NextResponse<DispatchEmailResponse>> =>
    dispatchEmailQueue(request)
);

export const POST = withRouteMonitoring(
  {
    routeKey: 'email_dispatch',
    slowThresholdMs: 4000,
  },
  async (request: NextRequest): Promise<NextResponse<DispatchEmailResponse>> =>
    dispatchEmailQueue(request)
);
