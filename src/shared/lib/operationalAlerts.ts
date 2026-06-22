import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';

export async function recordOperationalAlert(params: {
  category: string;
  fingerprint: string;
  message: string;
  metadata?: Record<string, unknown>;
  severity: 'warning' | 'critical';
}): Promise<void> {
  try {
    const { data: existing, error: selectError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('operational_alerts')
          .select('id, occurrence_count')
          .eq('category', params.category)
          .eq('fingerprint', params.fingerprint)
          .is('resolved_at', null)
          .maybeSingle())(),
      1500,
    );

    if (selectError) {
      throw selectError;
    }

    if (existing) {
      const { error } = await withTimeout(
        (async () =>
          supabaseServer
            .from('operational_alerts')
            .update({
              occurrence_count: Number(existing.occurrence_count) + 1,
              last_seen_at: new Date().toISOString(),
              message: params.message,
              metadata: params.metadata ?? {},
              severity: params.severity,
            })
            .eq('id', existing.id))(),
        1500,
      );

      if (error) {
        throw error;
      }

      return;
    }

    const { error } = await withTimeout(
      (async () =>
        supabaseServer.from('operational_alerts').insert({
          category: params.category,
          severity: params.severity,
          fingerprint: params.fingerprint,
          message: params.message,
          metadata: params.metadata ?? {},
        }))(),
      1500,
    );

    if (error) {
      throw error;
    }
  } catch (error) {
    console.error('Failed to record operational alert:', error);
  }
}
