import { supabaseServer } from '../../../lib/supabase-server.ts';
import { withTimeout } from '../../../lib/withTimeout.ts';
import {
  buildMonitoringEvent,
  DEFAULT_MONITORING_SAMPLE_RATE,
  type MonitoredRouteKey,
  type MonitoringEvent,
  shouldSampleMonitoringEvent,
} from './technicalMonitoringCore.ts';

const MONITORING_WRITE_TIMEOUT_MS = 1200;

type RouteMonitoringOptions = {
  routeKey: MonitoredRouteKey;
  sampleRate?: number;
  slowThresholdMs?: number;
};

type ResponseLike = Response;

export async function recordMonitoringEvent(event: MonitoringEvent): Promise<void> {
  try {
    const { error } = await withTimeout(
      (async () =>
        supabaseServer.rpc('record_route_monitoring_event', {
          p_route_key: event.routeKey,
          p_bucket_start: event.bucketStart,
          p_request_count: event.requestCount,
          p_success_count: event.successCount,
          p_client_error_count: event.clientErrorCount,
          p_server_error_count: event.serverErrorCount,
          p_timeout_count: event.timeoutCount,
          p_slow_count: event.slowCount,
          p_total_duration_ms: event.totalDurationMs,
          p_max_duration_ms: event.maxDurationMs,
        }))(),
      MONITORING_WRITE_TIMEOUT_MS
    );

    if (error) {
      throw error;
    }
  } catch (error) {
    console.error('Failed to write route monitoring aggregate:', error);
  }
}

export function withRouteMonitoring<TArgs extends unknown[], TResponse extends ResponseLike>(
  options: RouteMonitoringOptions,
  handler: (...args: TArgs) => Promise<TResponse>
): (...args: TArgs) => Promise<TResponse> {
  return async (...args: TArgs): Promise<TResponse> => {
    const startedAt = Date.now();

    try {
      const response = await handler(...args);
      const event = buildMonitoringEvent({
        routeKey: options.routeKey,
        durationMs: Date.now() - startedAt,
        statusCode: response.status,
        slowThresholdMs: options.slowThresholdMs,
      });

      if (
        shouldSampleMonitoringEvent({
          outcome: event.outcome,
          sampleRate: options.sampleRate ?? DEFAULT_MONITORING_SAMPLE_RATE,
        })
      ) {
        await recordMonitoringEvent(event);
      }

      return response;
    } catch (error) {
      const event = buildMonitoringEvent({
        routeKey: options.routeKey,
        durationMs: Date.now() - startedAt,
        error,
        slowThresholdMs: options.slowThresholdMs,
      });

      await recordMonitoringEvent(event);
      throw error;
    }
  };
}
