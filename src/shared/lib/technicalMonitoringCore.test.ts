import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildMonitoringEvent,
  classifyMonitoringResult,
  getMonitoringBucketStart,
  shouldSampleMonitoringEvent,
} from './technicalMonitoringCore.ts';

test('classifyMonitoringResult marks timeouts before generic server errors', () => {
  assert.deepEqual(
    classifyMonitoringResult({ statusCode: 504 }),
    {
      outcome: 'timeout',
      statusCode: 504,
    }
  );

  assert.deepEqual(
    classifyMonitoringResult({ error: new Error('Supabase request timed out.') }),
    {
      outcome: 'timeout',
      statusCode: 504,
    }
  );
});

test('classifyMonitoringResult distinguishes success, client, and server failures', () => {
  assert.equal(classifyMonitoringResult({ statusCode: 200 }).outcome, 'success');
  assert.equal(classifyMonitoringResult({ statusCode: 401 }).outcome, 'client_error');
  assert.equal(classifyMonitoringResult({ statusCode: 500 }).outcome, 'server_error');
});

test('shouldSampleMonitoringEvent only samples successes', () => {
  assert.equal(
    shouldSampleMonitoringEvent({
      outcome: 'success',
      sampleRate: 0.1,
      randomValue: 0.05,
    }),
    true
  );
  assert.equal(
    shouldSampleMonitoringEvent({
      outcome: 'success',
      sampleRate: 0.1,
      randomValue: 0.5,
    }),
    false
  );
  assert.equal(
    shouldSampleMonitoringEvent({
      outcome: 'server_error',
      sampleRate: 0.1,
      randomValue: 0.99,
    }),
    true
  );
});

test('buildMonitoringEvent records slow requests and hour buckets', () => {
  const now = new Date('2026-04-22T09:43:19.000Z');
  const event = buildMonitoringEvent({
    routeKey: 'admin_dashboard',
    durationMs: 3200,
    statusCode: 200,
    slowThresholdMs: 2500,
    now,
  });

  assert.equal(event.outcome, 'success');
  assert.equal(event.slowCount, 1);
  assert.equal(event.maxDurationMs, 3200);
  assert.equal(event.bucketStart, getMonitoringBucketStart(now));
});
