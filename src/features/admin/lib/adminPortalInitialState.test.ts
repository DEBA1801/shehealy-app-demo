import test from 'node:test';
import assert from 'node:assert/strict';

import {
  hasInitialAdminAppointmentRoster,
  hasInitialAdminDashboard,
  hasInitialAdminDoctorRoster,
  hasInitialAdminPatientRoster,
  hasInitialAdminSystemHealthIssues,
} from './adminPortalInitialState.ts';

test('dashboard guard accepts a generated dashboard payload', () => {
  assert.equal(hasInitialAdminDashboard(null), false);
  assert.equal(
    hasInitialAdminDashboard({
      period: '30days',
      generatedAt: new Date().toISOString(),
      metrics: {},
      appointments: [],
      topDoctors: [],
      activityLog: [],
      statusItems: [],
      consultationTrend: [],
      revenueTrend: [],
      systemHealth: {},
    }),
    true
  );
});

test('dashboard guard rejects payloads without revenue trend data', () => {
  assert.equal(
    hasInitialAdminDashboard({
      period: '30days',
      generatedAt: new Date().toISOString(),
      metrics: {},
      appointments: [],
      topDoctors: [],
      activityLog: [],
      statusItems: [],
      consultationTrend: [],
      systemHealth: {},
    }),
    false
  );
});

test('doctor roster guard accepts empty valid roster responses', () => {
  assert.equal(hasInitialAdminDoctorRoster(null), false);
  assert.equal(
    hasInitialAdminDoctorRoster({
      items: [],
      summary: {},
      page: 1,
      limit: 10,
      total: 0,
      has_more: false,
      status: 'all',
      search: '',
    }),
    true
  );
});

test('patient roster guard accepts empty valid roster responses', () => {
  assert.equal(hasInitialAdminPatientRoster(null), false);
  assert.equal(
    hasInitialAdminPatientRoster({
      items: [],
      summary: {},
      page: 1,
      limit: 10,
      total: 0,
      has_more: false,
      status: 'all',
      search: '',
    }),
    true
  );
});

test('appointment roster guard accepts empty valid roster responses', () => {
  assert.equal(hasInitialAdminAppointmentRoster(null), false);
  assert.equal(
    hasInitialAdminAppointmentRoster({
      items: [],
      summary: {},
      page: 1,
      limit: 10,
      total: 0,
      has_more: false,
      status: 'all',
    }),
    true
  );
});

test('system health issue guard accepts empty valid issue pages', () => {
  assert.equal(hasInitialAdminSystemHealthIssues(null), false);
  assert.equal(
    hasInitialAdminSystemHealthIssues({
      page: 1,
      limit: 20,
      hasMore: false,
      issues: [],
    }),
    true
  );
});
