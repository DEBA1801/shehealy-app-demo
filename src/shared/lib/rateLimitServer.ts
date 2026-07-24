import { NextResponse } from 'next/server';

import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import {
  getClientIp,
  hashRateLimitIdentifier,
  resolveRateLimitHashSecret,
  type RateLimitPolicy,
} from '@/src/shared/lib/rateLimit';
import { recordOperationalAlert } from '@/src/shared/lib/operationalAlerts';

export class RateLimitUnavailableError extends Error {
  constructor() {
    super('Rate limiting is temporarily unavailable.');
    this.name = 'RateLimitUnavailableError';
  }
}

export class RateLimitExceededError extends Error {
  retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super('Too many requests. Please try again later.');
    this.name = 'RateLimitExceededError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function enforceRateLimit(params: {
  identifier: string;
  policy: RateLimitPolicy;
  routeKey: string;
}): Promise<void> {
  const secret = resolveRateLimitHashSecret(process.env);

  if (!secret) {
    throw new RateLimitUnavailableError();
  }

  const identifierHash = hashRateLimitIdentifier({
    identifier: params.identifier,
    secret,
  });
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer.rpc('consume_rate_limit', {
        p_route_key: params.routeKey,
        p_identifier_hash: identifierHash,
        p_limit: params.policy.limit,
        p_window_seconds: params.policy.windowSeconds,
      }))(),
    5000,
  );

  if (error || !data?.[0]) {
    throw new RateLimitUnavailableError();
  }

  if (!data[0].allowed) {
    throw new RateLimitExceededError(
      Math.max(Number(data[0].retry_after_seconds) || 1, 1),
    );
  }
}

export function enforceRequestBodyLimit(request: Request, maxBytes: number): void {
  const contentLength = Number(request.headers.get('content-length'));

  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new RangeError('Request body is too large.');
  }
}

export function getRequestIp(request: Request): string {
  return getClientIp(request.headers);
}

export function rateLimitErrorResponse(error: unknown): NextResponse | null {
  if (error instanceof RateLimitExceededError) {
    void recordOperationalAlert({
      category: 'rate_limit',
      fingerprint: 'request_rejected',
      message: 'A request was rejected by distributed rate limiting.',
      metadata: { retry_after_seconds: error.retryAfterSeconds },
      severity: 'warning',
    });
    return NextResponse.json(
      { error: error.message },
      {
        status: 429,
        headers: { 'Retry-After': String(error.retryAfterSeconds) },
      },
    );
  }

  if (error instanceof RateLimitUnavailableError) {
    return NextResponse.json(
      { error: 'This service is temporarily unavailable. Please try again shortly.' },
      { status: 503 },
    );
  }

  return null;
}
