import { NextRequest, NextResponse } from 'next/server';

import { ingestResendWebhook } from '@/src/shared/lib/notifications';

type ResendWebhookResponse =
  | {
      success: true;
      result: Awaited<ReturnType<typeof ingestResendWebhook>>;
    }
  | {
      success: false;
      error: string;
    };

export async function POST(
  request: NextRequest
): Promise<NextResponse<ResendWebhookResponse>> {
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

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
