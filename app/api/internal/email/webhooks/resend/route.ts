import { NextRequest, NextResponse } from 'next/server';

import { ingestResendWebhook } from '@/src/shared/lib/notifications';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';
import { recordOperationalAlert } from '@/src/shared/lib/operationalAlerts';

type ResendWebhookResponse =
  | {
      success: true;
      result: Awaited<ReturnType<typeof ingestResendWebhook>>;
    }
  | {
      success: false;
      error: string;
    };

export const POST = withRouteMonitoring(
  {
    routeKey: 'email_webhook',
    slowThresholdMs: 3000,
  },
  async (request: NextRequest): Promise<NextResponse<ResendWebhookResponse>> => {
    try {
      const rawPayload = await request.text();
      const id = request.headers.get('svix-id');
      const timestamp = request.headers.get('svix-timestamp');
      const signature = request.headers.get('svix-signature');

      if (!id || !timestamp || !signature) {
        return NextResponse.json(
          {
            success: false,
            error: 'Missing webhook signature headers.',
          },
          { status: 400 }
        );
      }

      const result = await ingestResendWebhook({
        rawPayload,
        headers: {
          id,
          timestamp,
          signature,
        },
      });

      return NextResponse.json(
        {
          success: true,
          result,
        },
        { status: 200 }
      );
    } catch (error) {
      console.error('Unexpected error while ingesting Resend webhook:', error);
      void recordOperationalAlert({
        category: 'email_webhook',
        fingerprint: 'ingestion_failure',
        message: 'Resend webhook ingestion failed.',
        severity: 'warning',
      });

      if (error instanceof Error && error.message === 'Supabase request timed out.') {
        return NextResponse.json(
          {
            success: false,
            error: 'Timed out while processing the Resend webhook.',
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
);
