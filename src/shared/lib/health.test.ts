import assert from 'node:assert/strict';
import test from 'node:test';

import { summarizeHealthChecks } from './health.ts';

test('health summary is ready only when configuration, database, and queues are healthy', () => {
  assert.deepEqual(
    summarizeHealthChecks({
      configurationReady: true,
      databaseReady: true,
      pendingCalendarJobs: 2,
      pendingEmailNotifications: 4,
    }),
    {
      ready: true,
      checks: {
        configuration: true,
        database: true,
        calendar_queue: true,
        email_queue: true,
      },
      queues: {
        calendar_pending: 2,
        email_pending: 4,
      },
    },
  );

  assert.equal(
    summarizeHealthChecks({
      configurationReady: true,
      databaseReady: true,
      pendingCalendarJobs: 51,
      pendingEmailNotifications: 4,
    }).ready,
    false,
  );
});
