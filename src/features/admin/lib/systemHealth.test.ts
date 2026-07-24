import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildFallbackSystemHealthIssuePage,
  buildPaginatedSystemHealthIssuePageFromRows,
  buildSystemHealthSummary,
  classifySystemHealthStatus,
} from './systemHealth.ts';

function buildRow(params: {
  routeKey: string;
  bucketStart: string;
  requestCount: number;
  successCount?: number;
  clientErrorCount?: number;
  serverErrorCount?: number;
  timeoutCount?: number;
  slowCount?: number;
  totalDurationMs?: number;
  maxDurationMs?: number;
  updatedAt?: string;
}) {
  return {
    route_key: params.routeKey,
    bucket_start: params.bucketStart,
    request_count: params.requestCount,
    success_count: params.successCount ?? params.requestCount,
    client_error_count: params.clientErrorCount ?? 0,
    server_error_count: params.serverErrorCount ?? 0,
    timeout_count: params.timeoutCount ?? 0,
    slow_count: params.slowCount ?? 0,
    total_duration_ms: params.totalDurationMs ?? params.requestCount * 400,
    max_duration_ms: params.maxDurationMs ?? 650,
    updated_at: params.updatedAt ?? params.bucketStart,
  };
}

test('classifySystemHealthStatus keeps healthy traffic healthy', () => {
  assert.equal(
    classifySystemHealthStatus({
      requestCount: 18,
      successCount: 18,
      clientErrorCount: 0,
      serverErrorCount: 0,
      timeoutCount: 0,
      slowCount: 1,
      totalDurationMs: 7200,
      maxDurationMs: 900,
    }),
    'healthy'
  );
});

test('buildSystemHealthSummary marks repeated timeouts as degraded', () => {
  const now = new Date('2026-04-22T12:00:00.000Z');
  const summary = buildSystemHealthSummary(
    [
      buildRow({
        routeKey: 'healer_dashboard',
        bucketStart: '2026-04-22T09:00:00.000Z',
        requestCount: 12,
        successCount: 8,
        serverErrorCount: 1,
        timeoutCount: 3,
        slowCount: 4,
        totalDurationMs: 36000,
        maxDurationMs: 6200,
      }),
      buildRow({
        routeKey: 'healie_dashboard',
        bucketStart: '2026-04-22T10:00:00.000Z',
        requestCount: 14,
        successCount: 14,
        slowCount: 1,
        totalDurationMs: 7000,
      }),
    ],
    now
  );

  assert.equal(summary.overallStatus, 'degraded');
  assert.equal(
    summary.checks.find((check) => check.key === 'healer_portal')?.status,
    'degraded'
  );
  assert.match(summary.incidents[0]?.title ?? '', /timing out|timeout|fail|slow/i);
  assert.equal(summary.trend.length, 7);
});

test('buildSystemHealthSummary counts role-specific sign-ins in auth and their portal', () => {
  const now = new Date('2026-04-22T12:00:00.000Z');
  const summary = buildSystemHealthSummary(
    [
      buildRow({
        routeKey: 'auth_signin',
        bucketStart: '2026-04-22T09:00:00.000Z',
        requestCount: 3,
      }),
      buildRow({
        routeKey: 'healer_signin',
        bucketStart: '2026-04-22T09:30:00.000Z',
        requestCount: 2,
      }),
      buildRow({
        routeKey: 'healie_signin',
        bucketStart: '2026-04-22T09:45:00.000Z',
        requestCount: 1,
      }),
      buildRow({
        routeKey: 'patient_dashboard',
        bucketStart: '2026-04-22T10:00:00.000Z',
        requestCount: 4,
      }),
      buildRow({
        routeKey: 'doctor_dashboard',
        bucketStart: '2026-04-22T11:00:00.000Z',
        requestCount: 5,
      }),
    ],
    now
  );

  assert.equal(
    summary.checks.find((check) => check.key === 'auth')?.requestCount,
    6
  );
  assert.equal(
    summary.checks.find((check) => check.key === 'healie_portal')?.requestCount,
    5
  );
  assert.equal(
    summary.checks.find((check) => check.key === 'healer_portal')?.requestCount,
    7
  );
});

test('classifySystemHealthStatus treats no traffic as watch', () => {
  assert.equal(
    classifySystemHealthStatus({
      requestCount: 0,
      successCount: 0,
      clientErrorCount: 0,
      serverErrorCount: 0,
      timeoutCount: 0,
      slowCount: 0,
      totalDurationMs: 0,
      maxDurationMs: 0,
    }),
    'watch'
  );
});

test('classifySystemHealthStatus treats broken traffic as degraded when failures have no successes', () => {
  assert.equal(
    classifySystemHealthStatus({
      requestCount: 4,
      successCount: 0,
      clientErrorCount: 0,
      serverErrorCount: 2,
      timeoutCount: 0,
      slowCount: 0,
      totalDurationMs: 2400,
      maxDurationMs: 800,
    }),
    'degraded'
  );
});

test('buildSystemHealthSummary keeps email-only failures at overall watch', () => {
  const now = new Date('2026-04-22T12:00:00.000Z');
  const summary = buildSystemHealthSummary(
    [
      buildRow({
        routeKey: 'email_dispatch',
        bucketStart: '2026-04-22T09:00:00.000Z',
        requestCount: 5,
        successCount: 1,
        serverErrorCount: 4,
        totalDurationMs: 3200,
        maxDurationMs: 1100,
      }),
      buildRow({
        routeKey: 'healie_dashboard',
        bucketStart: '2026-04-22T10:00:00.000Z',
        requestCount: 8,
        successCount: 8,
        totalDurationMs: 3200,
        maxDurationMs: 600,
      }),
    ],
    now
  );

  assert.equal(summary.checks.find((check) => check.key === 'email')?.status, 'degraded');
  assert.equal(summary.overallStatus, 'watch');
});

test('buildSystemHealthSummary prioritizes critical degraded incidents ahead of non-critical ones', () => {
  const now = new Date('2026-04-22T12:00:00.000Z');
  const summary = buildSystemHealthSummary(
    [
      buildRow({
        routeKey: 'email_dispatch',
        bucketStart: '2026-04-22T09:00:00.000Z',
        requestCount: 5,
        successCount: 1,
        serverErrorCount: 4,
        totalDurationMs: 3200,
      }),
      buildRow({
        routeKey: 'healie_dashboard',
        bucketStart: '2026-04-22T10:00:00.000Z',
        requestCount: 6,
        successCount: 0,
        serverErrorCount: 6,
        totalDurationMs: 2800,
      }),
    ],
    now
  );

  assert.equal(summary.incidents[0]?.area, 'healie_portal');
  assert.equal(summary.overallStatus, 'degraded');
});

test('buildSystemHealthSummary keeps overall healthy when only warning states are present', () => {
  const summary = buildSystemHealthSummary([], new Date('2026-04-22T12:00:00.000Z'));

  assert.equal(summary.overallStatus, 'healthy');
  assert.equal(summary.incidents.length, 6);
  assert.equal(summary.checks.length, 6);
  assert.match(summary.incidents[0]?.title ?? '', /No recent .* activity was detected/i);
  assert.match(summary.incidents[0]?.detail ?? '', /last 24 hours/i);
});

test('buildSystemHealthSummary falls back to current incidents when recent issue history is empty', () => {
  const now = new Date('2026-04-22T12:00:00.000Z');
  const summary = buildSystemHealthSummary(
    [
      buildRow({
        routeKey: 'healie_dashboard',
        bucketStart: '2026-04-22T10:00:00.000Z',
        requestCount: 6,
        successCount: 0,
        serverErrorCount: 6,
        totalDurationMs: 2800,
      }),
    ],
    now
  );

  assert.equal(summary.incidents.length > 0, true);
  assert.equal(summary.recentIssues.length > 0, true);
  assert.equal(summary.recentIssues[0]?.area, 'healie_portal');
});

test('buildFallbackSystemHealthIssuePage returns current issues for the first page when history is empty', () => {
  const now = new Date('2026-04-22T12:00:00.000Z');
  const issuePage = buildFallbackSystemHealthIssuePage({
    rows: [
      buildRow({
        routeKey: 'healie_dashboard',
        bucketStart: '2026-04-22T10:00:00.000Z',
        requestCount: 6,
        successCount: 0,
        serverErrorCount: 6,
        totalDurationMs: 2800,
      }),
    ],
    now,
    page: 1,
    limit: 20,
  });

  assert.equal(issuePage.page, 1);
  assert.equal(issuePage.limit, 20);
  assert.equal(issuePage.hasMore, false);
  assert.equal(issuePage.issues.length > 0, true);
  assert.equal(issuePage.issues[0]?.area, 'healie_portal');
});

test('buildPaginatedSystemHealthIssuePageFromRows paginates seven-day issue history', () => {
  const rows = Array.from({ length: 25 }, (_, index) =>
    buildRow({
      routeKey: index % 2 === 0 ? 'admin_dashboard' : 'payment_verify',
      bucketStart: new Date(Date.UTC(2026, 3, 22, index)).toISOString(),
      requestCount: 4,
      successCount: 4,
      slowCount: 4,
      totalDurationMs: 20000,
      maxDurationMs: 5000,
    })
  );

  const firstPage = buildPaginatedSystemHealthIssuePageFromRows({
    rows,
    page: 1,
    limit: 20,
  });
  const secondPage = buildPaginatedSystemHealthIssuePageFromRows({
    rows,
    page: 2,
    limit: 20,
  });

  assert.equal(firstPage.issues.length, 20);
  assert.equal(firstPage.hasMore, true);
  assert.equal(firstPage.issues[0]?.occurredAt, '2026-04-23T00:00:00.000Z');
  assert.equal(secondPage.issues.length, 5);
  assert.equal(secondPage.hasMore, false);
});

test('fallback issue history maps healer sign-ins to auth and healer portal', () => {
  const page = buildPaginatedSystemHealthIssuePageFromRows({
    rows: [
      buildRow({
        routeKey: 'healer_signin',
        bucketStart: '2026-04-22T10:00:00.000Z',
        requestCount: 4,
        successCount: 0,
        serverErrorCount: 4,
      }),
    ],
    page: 1,
    limit: 20,
  });

  assert.deepEqual(
    page.issues.map((issue) => issue.area).sort(),
    ['auth', 'healer_portal']
  );
});
