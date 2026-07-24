import type {
  PaginatedSystemHealthIssueResponse,
  SystemHealthCheck,
  SystemHealthIncident,
  SystemHealthIssueRecord,
  SystemHealthStatus,
  SystemHealthSummary,
  SystemHealthTrendPoint,
} from '@/src/features/admin/lib/dashboard';
import type { MonitoredRouteKey } from '@/src/shared/lib/technicalMonitoringCore';

export type MonitoringAggregateRow = {
  route_key: string;
  bucket_start: string;
  request_count: number | null;
  success_count: number | null;
  client_error_count: number | null;
  server_error_count: number | null;
  timeout_count: number | null;
  slow_count: number | null;
  total_duration_ms: number | null;
  max_duration_ms: number | null;
  updated_at?: string | null;
};

export type SystemHealthIssueAggregateRow = {
  area: string;
  bucket_start: string;
  request_count: number | null;
  success_count: number | null;
  client_error_count: number | null;
  server_error_count: number | null;
  timeout_count: number | null;
  slow_count: number | null;
  total_duration_ms: number | null;
  max_duration_ms: number | null;
  updated_at?: string | null;
};

type SystemHealthAreaKey = SystemHealthCheck['key'];

export type AggregateTotals = {
  requestCount: number;
  successCount: number;
  clientErrorCount: number;
  serverErrorCount: number;
  timeoutCount: number;
  slowCount: number;
  totalDurationMs: number;
  maxDurationMs: number;
};

export const SYSTEM_HEALTH_THRESHOLDS = {
  degraded: {
    timeoutCount: 2,
    serverErrorCount: 3,
    failureRate: 0.2,
  },
  watch: {
    failureCount: 2,
    slowRate: 0.3,
    clientErrorRate: 0.5,
    averageLatencyMs: 4000,
  },
} as const;

const AREA_CONFIG: Array<{
  key: SystemHealthAreaKey;
  label: string;
  routeKeys: MonitoredRouteKey[];
}> = [
  {
    key: 'auth',
    label: 'Auth',
    routeKeys: [
      'auth_signin',
      'auth_signup',
      'healie_signin',
      'healer_signin',
      'admin_signin',
      'auth_session_start',
    ],
  },
  {
    key: 'healie_portal',
    label: 'Healie portal',
    routeKeys: ['healie_signin', 'healie_dashboard', 'patient_dashboard'],
  },
  {
    key: 'healer_portal',
    label: 'Healer portal',
    routeKeys: ['healer_signin', 'healer_dashboard', 'doctor_dashboard'],
  },
  {
    key: 'admin_portal',
    label: 'Admin portal',
    routeKeys: ['admin_signin', 'admin_dashboard'],
  },
  {
    key: 'payments',
    label: 'Payments',
    routeKeys: ['payment_verify', 'payment_webhook'],
  },
  {
    key: 'email',
    label: 'Email',
    routeKeys: ['email_dispatch', 'email_webhook'],
  },
];

const CRITICAL_CHECK_KEYS: ReadonlySet<SystemHealthAreaKey> = new Set([
  'auth',
  'database',
  'healie_portal',
  'healer_portal',
  'admin_portal',
  'payments',
]);

const AREA_CONFIG_BY_KEY = new Map<SystemHealthAreaKey, (typeof AREA_CONFIG)[number]>(
  AREA_CONFIG.map((area) => [area.key, area])
);

function createEmptyTotals(): AggregateTotals {
  return {
    requestCount: 0,
    successCount: 0,
    clientErrorCount: 0,
    serverErrorCount: 0,
    timeoutCount: 0,
    slowCount: 0,
    totalDurationMs: 0,
    maxDurationMs: 0,
  };
}

function isSystemHealthAreaKey(value: string): value is SystemHealthAreaKey {
  return (
    value === 'auth' ||
    value === 'healie_portal' ||
    value === 'healer_portal' ||
    value === 'admin_portal' ||
    value === 'payments' ||
    value === 'email' ||
    value === 'database'
  );
}

function getAreaConfigsForRouteKey(
  routeKey: string
): Array<(typeof AREA_CONFIG)[number]> {
  return AREA_CONFIG.filter((area) =>
    area.routeKeys.includes(routeKey as MonitoredRouteKey)
  );
}

function addRowToTotals(totals: AggregateTotals, row: MonitoringAggregateRow): AggregateTotals {
  return {
    requestCount: totals.requestCount + (row.request_count ?? 0),
    successCount: totals.successCount + (row.success_count ?? 0),
    clientErrorCount: totals.clientErrorCount + (row.client_error_count ?? 0),
    serverErrorCount: totals.serverErrorCount + (row.server_error_count ?? 0),
    timeoutCount: totals.timeoutCount + (row.timeout_count ?? 0),
    slowCount: totals.slowCount + (row.slow_count ?? 0),
    totalDurationMs: totals.totalDurationMs + (row.total_duration_ms ?? 0),
    maxDurationMs: Math.max(totals.maxDurationMs, row.max_duration_ms ?? 0),
  };
}

function reduceRows(rows: MonitoringAggregateRow[]): AggregateTotals {
  return rows.reduce(addRowToTotals, createEmptyTotals());
}

function getAverageLatencyMs(totals: AggregateTotals): number | null {
  if (totals.requestCount <= 0) {
    return null;
  }

  return Math.round(totals.totalDurationMs / totals.requestCount);
}

function getIssueCount(totals: AggregateTotals): number {
  return totals.serverErrorCount + totals.timeoutCount + totals.slowCount;
}

function getFailureCount(totals: AggregateTotals): number {
  return totals.serverErrorCount + totals.timeoutCount;
}

function getRate(numerator: number, denominator: number): number {
  if (denominator <= 0) {
    return 0;
  }

  return numerator / denominator;
}

function formatAreaLabelForSentence(label: string): string {
  return label.charAt(0).toLowerCase() + label.slice(1);
}

function getNoTrafficSummary(key: SystemHealthAreaKey): string {
  switch (key) {
    case 'auth':
      return 'No recent sign-in activity was detected.';
    case 'healie_portal':
      return 'No recent healie sign-in or dashboard activity was detected.';
    case 'healer_portal':
      return 'No recent healer sign-in or dashboard activity was detected.';
    case 'admin_portal':
      return 'No recent admin sign-in or workspace activity was detected.';
    case 'payments':
      return 'No recent payment activity was detected.';
    case 'email':
      return 'No recent email delivery activity was detected.';
    case 'database':
      return 'No recent database health check is available yet.';
    default:
      return 'No recent monitored activity was detected.';
  }
}

function getNoTrafficDetail(key: SystemHealthAreaKey): string {
  switch (key) {
    case 'auth':
      return 'Measured from password, OTP, and admin sign-in requests in the last 24 hours. This will update after new login activity is recorded.';
    case 'healie_portal':
      return 'Measured from healie sign-ins and dashboard requests in the last 24 hours.';
    case 'healer_portal':
      return 'Measured from healer sign-ins and dashboard requests in the last 24 hours.';
    case 'admin_portal':
      return 'Measured from admin sign-ins and dashboard requests in the last 24 hours.';
    case 'payments':
      return 'Measured from payment verification and Razorpay webhook requests in the last 24 hours. This will update after new payment activity is processed.';
    case 'email':
      return 'Measured from email dispatch and delivery webhook requests in the last 24 hours. This will update after email jobs or delivery callbacks run.';
    case 'database':
      return 'Measured from the latest live database probe when this page loads or when system health is refreshed.';
    default:
      return 'Measured from monitored requests in the last 24 hours. This will update after new traffic is recorded.';
  }
}

function getStatusRank(status: SystemHealthStatus): number {
  const ranking: Record<SystemHealthStatus, number> = {
    healthy: 0,
    watch: 1,
    degraded: 2,
  };

  return ranking[status];
}

function isCriticalCheckKey(key: SystemHealthAreaKey): boolean {
  return CRITICAL_CHECK_KEYS.has(key);
}

function isBrokenCheck(totals: AggregateTotals): boolean {
  if (totals.requestCount <= 0) {
    return false;
  }

  const failureCount = getFailureCount(totals);
  const failureRate = getRate(failureCount, totals.requestCount);

  return (
    totals.timeoutCount >= SYSTEM_HEALTH_THRESHOLDS.degraded.timeoutCount ||
    totals.serverErrorCount >= SYSTEM_HEALTH_THRESHOLDS.degraded.serverErrorCount ||
    failureRate >= SYSTEM_HEALTH_THRESHOLDS.degraded.failureRate ||
    (failureCount > 0 && totals.successCount <= 0)
  );
}

export function compareSystemHealthStatus(
  left: SystemHealthStatus,
  right: SystemHealthStatus
): SystemHealthStatus {
  return getStatusRank(left) >= getStatusRank(right) ? left : right;
}

export function classifySystemHealthStatus(totals: AggregateTotals): SystemHealthStatus {
  if (totals.requestCount <= 0) {
    return 'watch';
  }

  const failureCount = getFailureCount(totals);
  const slowRate = getRate(totals.slowCount, totals.requestCount);
  const clientErrorRate = getRate(totals.clientErrorCount, totals.requestCount);
  const averageLatencyMs = getAverageLatencyMs(totals) ?? 0;

  if (isBrokenCheck(totals)) {
    return 'degraded';
  }

  if (
    failureCount >= SYSTEM_HEALTH_THRESHOLDS.watch.failureCount ||
    slowRate >= SYSTEM_HEALTH_THRESHOLDS.watch.slowRate ||
    clientErrorRate >= SYSTEM_HEALTH_THRESHOLDS.watch.clientErrorRate ||
    averageLatencyMs >= SYSTEM_HEALTH_THRESHOLDS.watch.averageLatencyMs
  ) {
    return 'watch';
  }

  return 'healthy';
}

function formatDurationSummary(averageLatencyMs: number | null): string {
  if (averageLatencyMs === null) {
    return 'Monitoring is collecting data.';
  }

  if (averageLatencyMs < 1000) {
    return `Average response time ${averageLatencyMs}ms.`;
  }

  return `Average response time ${(averageLatencyMs / 1000).toFixed(1)}s.`;
}

function buildCheckSummary(
  key: SystemHealthAreaKey,
  label: string,
  status: SystemHealthStatus,
  totals: AggregateTotals
): string {
  const failureCount = getFailureCount(totals);

  if (totals.requestCount <= 0) {
    return getNoTrafficSummary(key);
  }

  if (status === 'degraded') {
    if (totals.timeoutCount >= 2) {
      return `${label} requests are timing out repeatedly.`;
    }

    if (failureCount > 0 && totals.successCount <= 0) {
      return `${label} appears unavailable right now.`;
    }

    if (failureCount >= 3) {
      return `${label} requests are failing repeatedly.`;
    }

    return `${label} is experiencing a critical issue.`;
  }

  if (status === 'watch') {
    if (label === 'Email' && failureCount >= 1) {
      return 'Email delivery is having issues, but core platform functions are available.';
    }

    if (failureCount >= 1) {
      return `${label} had a few failed requests recently.`;
    }

    if (totals.clientErrorCount > 0) {
      return `${label} is responding with more rejected requests than usual.`;
    }

    return `${label} is working, but responding more slowly than normal.`;
  }

  return `${label} is operating normally.`;
}

function buildCheckDetail(
  key: SystemHealthAreaKey,
  label: string,
  totals: AggregateTotals
): string {
  if (totals.requestCount <= 0) {
    return getNoTrafficDetail(key);
  }

  const averageLatency = getAverageLatencyMs(totals);
  const segments = [
    `Measured from the last 24 hours`,
    `${totals.requestCount.toLocaleString('en-IN')} ${formatAreaLabelForSentence(label)} requests`,
    `${getFailureCount(totals)} failed or timed-out requests`,
    `${totals.slowCount} slower-than-normal responses`,
    formatDurationSummary(averageLatency).replace(/\.$/, ''),
  ];

  return segments.join(' · ');
}

function buildIssueDetail(label: string, totals: AggregateTotals): string {
  const averageLatency = getAverageLatencyMs(totals);
  const segments = [
    `${totals.requestCount.toLocaleString('en-IN')} monitored ${formatAreaLabelForSentence(label)} requests`,
    `${getFailureCount(totals)} failed or timed-out requests`,
    `${totals.slowCount} slower-than-normal responses`,
    formatDurationSummary(averageLatency).replace(/\.$/, ''),
  ];

  return segments.join(' · ');
}

function buildIncident(check: SystemHealthCheck): SystemHealthIncident {
  return {
    id: `incident-${check.key}`,
    area: check.key,
    status: check.status,
    title: check.summary,
    detail: check.detail,
  };
}

function getIncidentPriority(
  check: Pick<SystemHealthIncident, 'area' | 'status'>
): number {
  if (check.status === 'degraded' && isCriticalCheckKey(check.area)) {
    return 0;
  }

  if (check.status === 'degraded') {
    return 1;
  }

  if (check.status === 'watch' && isCriticalCheckKey(check.area)) {
    return 2;
  }

  return 3;
}

function getOverallSystemHealthStatus(checks: SystemHealthCheck[]): SystemHealthStatus {
  const hasCriticalDegraded = checks.some(
    (check) => isCriticalCheckKey(check.key) && check.status === 'degraded'
  );

  if (hasCriticalDegraded) {
    return 'degraded';
  }

  const hasNonCriticalDegraded = checks.some(
    (check) => !isCriticalCheckKey(check.key) && check.status === 'degraded'
  );

  return hasNonCriticalDegraded ? 'watch' : 'healthy';
}

function getRowsForWindow(
  rows: MonitoringAggregateRow[],
  routeKeys: MonitoredRouteKey[],
  windowStart: Date,
  now: Date
): MonitoringAggregateRow[] {
  const allowedRouteKeys = new Set<string>(routeKeys);

  return rows.filter((row) => {
    if (!allowedRouteKeys.has(row.route_key)) {
      return false;
    }

    const bucketStart = new Date(row.bucket_start);

    return (
      Number.isFinite(bucketStart.getTime()) &&
      bucketStart >= windowStart &&
      bucketStart <= now
    );
  });
}

function getCheckOccurredAt(
  check: SystemHealthCheck,
  rows: MonitoringAggregateRow[],
  fallbackOccurredAt: string
): string {
  const area = AREA_CONFIG_BY_KEY.get(check.key);

  if (!area) {
    return fallbackOccurredAt;
  }

  return (
    rows
      .filter((row) => area.routeKeys.includes(row.route_key as MonitoredRouteKey))
      .map((row) => row.updated_at ?? row.bucket_start)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? fallbackOccurredAt
  );
}

function buildFallbackRecentIssues(
  checks: SystemHealthCheck[],
  rows: MonitoringAggregateRow[],
  fallbackOccurredAt: string
): SystemHealthIssueRecord[] {
  return checks
    .filter((check) => check.status !== 'healthy')
    .map((check) => ({
      id: `current-issue-${check.key}`,
      area: check.key,
      label: check.label,
      status: check.status,
      title: check.summary,
      detail: check.detail,
      occurredAt: getCheckOccurredAt(check, rows, fallbackOccurredAt),
    }))
    .sort((left, right) => {
      const priorityDelta =
        getIncidentPriority(left) - getIncidentPriority(right);

      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      return getStatusRank(right.status) - getStatusRank(left.status);
    });
}

function getDailyWindowRange(now: Date, dayOffset: number): { start: Date; end: Date } {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  end.setDate(end.getDate() - dayOffset);

  const start = new Date(end);
  start.setHours(0, 0, 0, 0);

  return {
    start,
    end,
  };
}

function formatTrendLabel(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function buildSystemHealthIssueRecord(
  row: SystemHealthIssueAggregateRow
): SystemHealthIssueRecord | null {
  if (!isSystemHealthAreaKey(row.area) || row.area === 'database') {
    return null;
  }

  const area = AREA_CONFIG_BY_KEY.get(row.area);

  if (!area) {
    return null;
  }

  const totals: AggregateTotals = {
    requestCount: row.request_count ?? 0,
    successCount: row.success_count ?? 0,
    clientErrorCount: row.client_error_count ?? 0,
    serverErrorCount: row.server_error_count ?? 0,
    timeoutCount: row.timeout_count ?? 0,
    slowCount: row.slow_count ?? 0,
    totalDurationMs: row.total_duration_ms ?? 0,
    maxDurationMs: row.max_duration_ms ?? 0,
  };
  const status = classifySystemHealthStatus(totals);

  if (status === 'healthy' || totals.requestCount <= 0) {
    return null;
  }

  return {
    id: `issue-${area.key}-${row.bucket_start}`,
    area: area.key,
    label: area.label,
    status,
    title: buildCheckSummary(area.key, area.label, status, totals),
    detail: buildIssueDetail(area.label, totals),
    occurredAt: row.updated_at ?? row.bucket_start,
  };
}

export function buildSystemHealthIssueRecords(
  rows: SystemHealthIssueAggregateRow[]
): SystemHealthIssueRecord[] {
  return rows
    .map(buildSystemHealthIssueRecord)
    .filter((issue): issue is SystemHealthIssueRecord => issue !== null);
}

export function buildPaginatedSystemHealthIssuePageFromRows(params: {
  rows: MonitoringAggregateRow[];
  page: number;
  limit: number;
}): PaginatedSystemHealthIssueResponse {
  const groupedRows = new Map<string, SystemHealthIssueAggregateRow>();

  for (const row of params.rows) {
    const areas = getAreaConfigsForRouteKey(row.route_key);

    if (areas.length === 0) {
      continue;
    }

    for (const area of areas) {
      const key = `${area.key}:${row.bucket_start}`;
      const current =
        groupedRows.get(key) ??
        ({
          area: area.key,
          bucket_start: row.bucket_start,
          request_count: 0,
          success_count: 0,
          client_error_count: 0,
          server_error_count: 0,
          timeout_count: 0,
          slow_count: 0,
          total_duration_ms: 0,
          max_duration_ms: 0,
          updated_at: row.updated_at ?? row.bucket_start,
        } satisfies SystemHealthIssueAggregateRow);

      current.request_count = (current.request_count ?? 0) + (row.request_count ?? 0);
      current.success_count = (current.success_count ?? 0) + (row.success_count ?? 0);
      current.client_error_count =
        (current.client_error_count ?? 0) + (row.client_error_count ?? 0);
      current.server_error_count =
        (current.server_error_count ?? 0) + (row.server_error_count ?? 0);
      current.timeout_count = (current.timeout_count ?? 0) + (row.timeout_count ?? 0);
      current.slow_count = (current.slow_count ?? 0) + (row.slow_count ?? 0);
      current.total_duration_ms =
        (current.total_duration_ms ?? 0) + (row.total_duration_ms ?? 0);
      current.max_duration_ms = Math.max(
        current.max_duration_ms ?? 0,
        row.max_duration_ms ?? 0
      );

      if ((row.updated_at ?? row.bucket_start) > (current.updated_at ?? current.bucket_start)) {
        current.updated_at = row.updated_at ?? row.bucket_start;
      }

      groupedRows.set(key, current);
    }
  }

  const allIssues = buildSystemHealthIssueRecords(
    Array.from(groupedRows.values()).sort((left, right) => {
      const bucketDelta = right.bucket_start.localeCompare(left.bucket_start);

      if (bucketDelta !== 0) {
        return bucketDelta;
      }

      const updatedDelta = (right.updated_at ?? right.bucket_start).localeCompare(
        left.updated_at ?? left.bucket_start
      );

      if (updatedDelta !== 0) {
        return updatedDelta;
      }

      return left.area.localeCompare(right.area);
    })
  );
  const offset = Math.max(0, (params.page - 1) * params.limit);
  const issues = allIssues.slice(offset, offset + params.limit);

  return {
    page: params.page,
    limit: params.limit,
    hasMore: allIssues.length > offset + params.limit,
    issues,
  };
}

export function buildFallbackSystemHealthIssuePage(params: {
  rows: MonitoringAggregateRow[];
  now?: Date;
  page: number;
  limit: number;
  extraChecks?: SystemHealthCheck[];
}): PaginatedSystemHealthIssueResponse {
  const summary = buildSystemHealthSummary(
    params.rows,
    params.now ?? new Date(),
    params.extraChecks ?? []
  );
  const offset = Math.max(0, (params.page - 1) * params.limit);
  const issues = summary.recentIssues.slice(offset, offset + params.limit);

  return {
    page: params.page,
    limit: params.limit,
    hasMore: summary.recentIssues.length > offset + params.limit,
    issues,
  };
}

export function buildSystemHealthSummary(
  rows: MonitoringAggregateRow[],
  now = new Date(),
  extraChecks: SystemHealthCheck[] = [],
  recentIssues: SystemHealthIssueRecord[] = []
): SystemHealthSummary {
  const checks: SystemHealthCheck[] = [
    ...AREA_CONFIG.map((area) => {
      const windowStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const areaRows = getRowsForWindow(rows, area.routeKeys, windowStart, now);
      const totals = reduceRows(areaRows);
      const status = classifySystemHealthStatus(totals);

      return {
        key: area.key,
        label: area.label,
        status,
        summary: buildCheckSummary(area.key, area.label, status, totals),
        detail: buildCheckDetail(area.key, area.label, totals),
        requestCount: totals.requestCount,
        averageLatencyMs: getAverageLatencyMs(totals),
        errorRate: getRate(getFailureCount(totals), totals.requestCount),
        slowRate: getRate(totals.slowCount, totals.requestCount),
        timeoutCount: totals.timeoutCount,
      };
    }),
    ...extraChecks,
  ];

  const overallStatus = getOverallSystemHealthStatus(checks);
  const incidents = checks
    .filter((check) => check.status !== 'healthy')
    .map(buildIncident)
    .sort((left, right) => {
      const priorityDelta =
        getIncidentPriority(left) - getIncidentPriority(right);

      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      return getStatusRank(right.status) - getStatusRank(left.status);
    });
  const trend: SystemHealthTrendPoint[] = Array.from({ length: 7 }, (_, index) => {
    const dayOffset = 6 - index;
    const { start, end } = getDailyWindowRange(now, dayOffset);
    const dayRows = rows.filter((row) => {
      const bucketStart = new Date(row.bucket_start);

      return (
        Number.isFinite(bucketStart.getTime()) &&
        bucketStart >= start &&
        bucketStart <= end
      );
    });
    const totals = reduceRows(dayRows);
    const status = classifySystemHealthStatus(totals);

    return {
      label: formatTrendLabel(start),
      status,
      requestCount: totals.requestCount,
      issueCount: getIssueCount(totals),
    };
  });

  const lastUpdated =
    rows
      .map((row) => row.updated_at ?? row.bucket_start)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? now.toISOString();
  const effectiveRecentIssues =
    recentIssues.length > 0
      ? recentIssues
      : buildFallbackRecentIssues(checks, rows, lastUpdated);

  return {
    overallStatus,
    lastUpdated,
    checks,
    incidents,
    recentIssues: effectiveRecentIssues,
    trend,
  };
}
