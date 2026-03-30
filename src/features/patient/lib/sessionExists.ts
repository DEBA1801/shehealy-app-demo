import { supabaseServer } from '@/lib/supabase-server';

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(new Error('Supabase request timed out.'));
      }, timeoutMs);
    }),
  ]);
}

export async function sessionExists(sessionId: string): Promise<boolean> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_sessions')
        .select('id')
        .eq('id', sessionId)
        .maybeSingle())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to verify session.');
  }

  return Boolean(data?.id);
}
