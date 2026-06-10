import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildAdminWorkspaceNextPath,
  resolveAdminWorkspaceRoute,
} from './adminWorkspaceRouting.ts';

test('admin root resolves to dashboard workspace', () => {
  assert.deepEqual(
    resolveAdminWorkspaceRoute({
      pathname: '/admin',
      searchParams: new URLSearchParams(),
    }),
    { workspace: 'dashboard', nextPath: '/admin' }
  );
});

test('admin workspace query resolves healers workspace', () => {
  assert.deepEqual(
    resolveAdminWorkspaceRoute({
      pathname: '/admin',
      searchParams: new URLSearchParams('workspace=healers'),
    }),
    { workspace: 'doctors', nextPath: '/admin?workspace=healers' }
  );
});

test('admin workspace query resolves patients workspace', () => {
  assert.deepEqual(
    resolveAdminWorkspaceRoute({
      pathname: '/admin',
      searchParams: new URLSearchParams('workspace=patients'),
    }),
    { workspace: 'patients', nextPath: '/admin?workspace=patients' }
  );
});

test('admin workspace query resolves appointments workspace', () => {
  assert.deepEqual(
    resolveAdminWorkspaceRoute({
      pathname: '/admin',
      searchParams: new URLSearchParams('workspace=appointments'),
    }),
    { workspace: 'appointments', nextPath: '/admin?workspace=appointments' }
  );
});

test('admin system health issues route resolves system health workspace', () => {
  assert.deepEqual(
    resolveAdminWorkspaceRoute({
      pathname: '/admin/system-health/issues',
      searchParams: new URLSearchParams(),
    }),
    {
      workspace: 'system_health_issues',
      nextPath: '/admin/system-health/issues',
    }
  );
});

test('buildAdminWorkspaceNextPath preserves safe query params', () => {
  assert.equal(
    buildAdminWorkspaceNextPath('/admin', new URLSearchParams('workspace=patients')),
    '/admin?workspace=patients'
  );
});
