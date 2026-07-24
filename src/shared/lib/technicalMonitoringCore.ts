export type MonitoringOutcome = 'success' | 'client_error' | 'server_error' | 'timeout';

export type MonitoredRouteKey =
  | 'auth_signin'
  | 'auth_signup'
  | 'healie_signin'
  | 'healer_signin'
  | 'admin_signin'
  | 'auth_session_start'
  | 'eiva_session_start'
  | 'healie_dashboard'
  | 'patient_dashboard'
  | 'healer_dashboard'
  | 'doctor_dashboard'
  | 'admin_dashboard'
  | 'payment_verify'
  | 'payment_webhook'
  | 'email_dispatch'
  | 'email_webhook'
  | 'google_calendar_dispatch';

export type MonitoringEvent = {
  routeKey: MonitoredRouteKey;
  bucketStart: string;
  durationMs: number;
  outcome: MonitoringOutcome;
  requestCount: number;
  successCount: number;
  clientErrorCount: number;
  serverErrorCount: number;
  timeoutCount: number;
  slowCount: number;
  totalDurationMs: number;
  maxDurationMs: number;
};

export type MonitoringClassification = {
  outcome: MonitoringOutcome;
  statusCode: number;
};

export const DEFAULT_MONITORING_SAMPLE_RATE = 0.1;
export const DEFAULT_MONITORING_SLOW_THRESHOLD_MS = 2500;

function normalizeDurationMs(durationMs: number): number {
  if (!Number.isFinite(durationMs) || durationMs < 0) {
    return 0;
  }

  return Math.round(durationMs);
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.message === 'Supabase request timed out.';
}

export function getMonitoringBucketStart(value: Date): string {
  const bucketStart = new Date(value);
  bucketStart.setMinutes(0, 0, 0);
  return bucketStart.toISOString();
}

export function classifyMonitoringResult(params: {
  statusCode?: number;
  error?: unknown;
}): MonitoringClassification {
  if (isTimeoutError(params.error) || params.statusCode === 408 || params.statusCode === 504) {
    return {
      outcome: 'timeout',
      statusCode: params.statusCode ?? 504,
    };
  }

  const statusCode = params.statusCode ?? 500;

  if (statusCode >= 500) {
    return {
      outcome: 'server_error',
      statusCode,
    };
  }

  if (statusCode >= 400) {
    return {
      outcome: 'client_error',
      statusCode,
    };
  }

  return {
    outcome: 'success',
    statusCode,
  };
}

export function shouldSampleMonitoringEvent(params: {
  outcome: MonitoringOutcome;
  sampleRate?: number;
  randomValue?: number;
}): boolean {
  if (params.outcome !== 'success') {
    return true;
  }

  const sampleRate = params.sampleRate ?? DEFAULT_MONITORING_SAMPLE_RATE;

  if (!(sampleRate > 0)) {
    return false;
  }

  if (sampleRate >= 1) {
    return true;
  }

  return (params.randomValue ?? Math.random()) < sampleRate;
}

export function buildMonitoringEvent(params: {
  routeKey: MonitoredRouteKey;
  durationMs: number;
  statusCode?: number;
  error?: unknown;
  slowThresholdMs?: number;
  now?: Date;
}): MonitoringEvent {
  const durationMs = normalizeDurationMs(params.durationMs);
  const classification = classifyMonitoringResult({
    statusCode: params.statusCode,
    error: params.error,
  });
  const bucketStart = getMonitoringBucketStart(params.now ?? new Date());
  const slowThresholdMs = params.slowThresholdMs ?? DEFAULT_MONITORING_SLOW_THRESHOLD_MS;
  const isSlow = durationMs >= slowThresholdMs;

  return {
    routeKey: params.routeKey,
    bucketStart,
    durationMs,
    outcome: classification.outcome,
    requestCount: 1,
    successCount: classification.outcome === 'success' ? 1 : 0,
    clientErrorCount: classification.outcome === 'client_error' ? 1 : 0,
    serverErrorCount: classification.outcome === 'server_error' ? 1 : 0,
    timeoutCount: classification.outcome === 'timeout' ? 1 : 0,
    slowCount: isSlow ? 1 : 0,
    totalDurationMs: durationMs,
    maxDurationMs: durationMs,
  };
}
