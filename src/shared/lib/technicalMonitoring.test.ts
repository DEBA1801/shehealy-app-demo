import assert from 'node:assert/strict';
import test from 'node:test';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY ??= 'test-secret-key';

const monitoringModule = await import('./technicalMonitoring.ts');
const supabaseModule = await import('../../../lib/supabase-server.ts');

test('recordMonitoringEvent swallows Supabase write failures', async () => {
  const originalRpc = supabaseModule.supabaseServer.rpc;
  const originalConsoleError = console.error;

  console.error = () => {};
  supabaseModule.supabaseServer.rpc = (async () => {
    throw new Error('write failed');
  }) as unknown as typeof supabaseModule.supabaseServer.rpc;

  try {
    await assert.doesNotReject(
      monitoringModule.recordMonitoringEvent({
        routeKey: 'healie_dashboard',
        bucketStart: '2026-04-22T09:00:00.000Z',
        durationMs: 420,
        outcome: 'success',
        requestCount: 1,
        successCount: 1,
        clientErrorCount: 0,
        serverErrorCount: 0,
        timeoutCount: 0,
        slowCount: 0,
        totalDurationMs: 420,
        maxDurationMs: 420,
      })
    );
  } finally {
    supabaseModule.supabaseServer.rpc = originalRpc;
    console.error = originalConsoleError;
  }
});

test('withRouteMonitoring returns the original response even if monitoring writes fail', async () => {
  const originalRpc = supabaseModule.supabaseServer.rpc;
  const originalConsoleError = console.error;

  console.error = () => {};
  supabaseModule.supabaseServer.rpc = (async () => {
    throw new Error('write failed');
  }) as unknown as typeof supabaseModule.supabaseServer.rpc;

  try {
    const monitoredHandler = monitoringModule.withRouteMonitoring(
      {
        routeKey: 'email_dispatch',
        sampleRate: 1,
      },
      async () => new Response('ok', { status: 200 })
    );
    const response = await monitoredHandler();

    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'ok');
  } finally {
    supabaseModule.supabaseServer.rpc = originalRpc;
    console.error = originalConsoleError;
  }
});

test('withRouteMonitoring waits for a sampled monitoring write to finish', async () => {
  const originalRpc = supabaseModule.supabaseServer.rpc;
  let releaseRpc: () => void = () => {
    throw new Error('Monitoring RPC did not start.');
  };

  supabaseModule.supabaseServer.rpc = (() =>
    new Promise((resolve) => {
      releaseRpc = () => resolve({ data: null, error: null });
    })) as unknown as typeof supabaseModule.supabaseServer.rpc;

  try {
    const monitoredHandler = monitoringModule.withRouteMonitoring(
      {
        routeKey: 'admin_dashboard',
        sampleRate: 1,
      },
      async () => new Response('ok', { status: 200 })
    );
    let handlerFinished = false;
    const responsePromise = monitoredHandler().then((response) => {
      handlerFinished = true;
      return response;
    });

    await Promise.resolve();

    assert.equal(handlerFinished, false);
    releaseRpc();

    const response = await responsePromise;
    assert.equal(response.status, 200);
  } finally {
    supabaseModule.supabaseServer.rpc = originalRpc;
  }
});
