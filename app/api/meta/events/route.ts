import { NextRequest, NextResponse } from 'next/server';

import {
  isAllowedMetaSourceUrl,
  isMetaEventName,
  isValidMetaEventId,
  sanitizeMetaCustomData,
} from '@/src/shared/lib/metaConversions';
import { META_PIXEL_ID } from '@/src/shared/lib/metaConfig';
import {
  enforceRequestBodyLimit,
  getRequestIp,
} from '@/src/shared/lib/rateLimitServer';
import {
  TRACKING_CONSENT_COOKIE_NAME,
  parseTrackingConsentCookie,
} from '@/src/shared/lib/trackingConsent';

const META_GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || 'v26.0';

type MetaEventRequestBody = {
  event_name?: unknown;
  event_id?: unknown;
  event_source_url?: unknown;
  custom_data?: unknown;
};

function getAllowedOrigins(request: NextRequest): Set<string> {
  const origins = new Set([request.nextUrl.origin]);
  const configuredBaseUrl = process.env.APP_BASE_URL;

  if (configuredBaseUrl) {
    try {
      origins.add(new URL(configuredBaseUrl).origin);
    } catch {
      // APP_BASE_URL validation is handled elsewhere; ignore it here if invalid.
    }
  }

  return origins;
}

function getCookieValue(request: NextRequest, name: string): string | undefined {
  const value = request.cookies.get(name)?.value.trim();
  return value && value.length <= 512 ? value : undefined;
}

export async function POST(request: NextRequest) {
  let body: MetaEventRequestBody;

  try {
    enforceRequestBodyLimit(request, 8_192);
    body = (await request.json()) as MetaEventRequestBody;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof RangeError ? error.message : 'Invalid JSON body.' },
      { status: error instanceof RangeError ? 413 : 400 },
    );
  }

  if (
    !isMetaEventName(body.event_name) ||
    !isValidMetaEventId(body.event_id) ||
    !isAllowedMetaSourceUrl(body.event_source_url, getAllowedOrigins(request))
  ) {
    return NextResponse.json({ error: 'Invalid Meta event.' }, { status: 400 });
  }

  const trackingConsent = parseTrackingConsentCookie(
    request.cookies.get(TRACKING_CONSENT_COOKIE_NAME)?.value,
  );

  if (!trackingConsent?.marketing) {
    return NextResponse.json(
      { error: 'Marketing consent is required.' },
      { status: 403 },
    );
  }

  if (!META_PIXEL_ID) {
    return NextResponse.json(
      { error: 'Meta Pixel is not configured.' },
      { status: 503 },
    );
  }

  const accessToken = process.env.META_CONVERSIONS_API_TOKEN;

  if (!accessToken) {
    return NextResponse.json(
      { error: 'Meta Conversions API is not configured.' },
      { status: 503 },
    );
  }

  const userData: Record<string, string> = {
    client_ip_address: getRequestIp(request),
    client_user_agent: request.headers.get('user-agent') || 'unknown',
  };
  const fbp = getCookieValue(request, '_fbp');
  const fbc = getCookieValue(request, '_fbc');

  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;

  const payload: Record<string, unknown> = {
    data: [
      {
        event_name: body.event_name,
        event_time: Math.floor(Date.now() / 1000),
        event_id: body.event_id,
        event_source_url: body.event_source_url,
        action_source: 'website',
        user_data: userData,
        custom_data: sanitizeMetaCustomData(
          body.event_name,
          body.custom_data,
        ),
      },
    ],
    access_token: accessToken,
  };

  if (process.env.META_TEST_EVENT_CODE) {
    payload.test_event_code = process.env.META_TEST_EVENT_CODE;
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${encodeURIComponent(META_PIXEL_ID)}/events`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
      },
    );

    if (!response.ok) {
      const responseText = (await response.text()).slice(0, 1_000);
      console.error('Meta Conversions API rejected an event.', {
        eventName: body.event_name,
        status: response.status,
        response: responseText,
      });
      return NextResponse.json({ error: 'Meta event delivery failed.' }, { status: 502 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Meta Conversions API request failed.', {
      eventName: body.event_name,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return NextResponse.json({ error: 'Meta event delivery failed.' }, { status: 502 });
  }
}
