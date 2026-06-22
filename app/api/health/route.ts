import { NextResponse } from 'next/server';

import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { summarizeHealthChecks } from '@/src/shared/lib/health';
import { recordOperationalAlert } from '@/src/shared/lib/operationalAlerts';
import { getProductionConfigurationStatus } from '@/src/shared/lib/productionConfig';

export const dynamic = 'force-dynamic';

async function getPendingCount(
  table: 'email_notifications' | 'google_calendar_sync_jobs',
  statusColumn: 'queue_status',
): Promise<{ count: number; ready: boolean }> {
  const { count, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from(table)
        .select('id', { count: 'exact', head: true })
        .eq(statusColumn, 'pending'))(),
    5000,
  );

  return {
    count: count ?? 0,
    ready: !error,
  };
}

export async function GET() {
  const configuration = getProductionConfigurationStatus(process.env);
  const [emailQueue, calendarQueue] = await Promise.all([
    getPendingCount('email_notifications', 'queue_status'),
    getPendingCount('google_calendar_sync_jobs', 'queue_status'),
  ]);
  const summary = summarizeHealthChecks({
    configurationReady: configuration.ready,
    databaseReady: emailQueue.ready && calendarQueue.ready,
    pendingEmailNotifications: emailQueue.count,
    pendingCalendarJobs: calendarQueue.count,
  });

  if (!summary.checks.email_queue) {
    void recordOperationalAlert({
      category: 'queue_backlog',
      fingerprint: 'email_pending',
      message: 'Email notification queue exceeded the readiness threshold.',
      metadata: { pending: emailQueue.count },
      severity: 'critical',
    });
  }

  if (!summary.checks.calendar_queue) {
    void recordOperationalAlert({
      category: 'queue_backlog',
      fingerprint: 'calendar_pending',
      message: 'Google Calendar queue exceeded the readiness threshold.',
      metadata: { pending: calendarQueue.count },
      severity: 'warning',
    });
  }

  return NextResponse.json(summary, {
    status: summary.ready ? 200 : 503,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
