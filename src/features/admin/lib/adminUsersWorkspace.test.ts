import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { adminPrimaryNavItems } from './adminNav.ts';
import { resolveAdminWorkspaceRoute } from './adminWorkspaceRouting.ts';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('admin primary navigation exposes Users menu item', () => {
  assert.deepEqual(
    adminPrimaryNavItems.find((item) => item.label === 'Users'),
    {
      href: '/admin?workspace=users',
      label: 'Users',
      icon: 'users',
    }
  );
});

test('admin workspace routing resolves users workspace', () => {
  assert.deepEqual(
    resolveAdminWorkspaceRoute({
      pathname: '/admin',
      searchParams: new URLSearchParams('workspace=users'),
    }),
    { workspace: 'users', nextPath: '/admin?workspace=users' }
  );
});

test('admin reset page renders the users workspace component', () => {
  const source = readSource('src/features/admin/components/AdminResetPage.tsx');

  assert.match(source, /AdminUsersPage/);
  assert.match(source, /activeWorkspace === "users"/);
});

test('admin users page exposes roster and account actions', () => {
  const source = readSource('src/features/admin/components/AdminUsersPage.tsx');
  const hookSource = readSource('src/features/admin/hooks/useAdminUsers.ts');

  assert.match(source, /Users List/);
  assert.match(source, /All users/);
  assert.match(source, /Admins/);
  assert.match(source, /Add user/);
  assert.match(source, /PlusIcon/);
  assert.match(source, /View Profile/);
  assert.match(source, /Edit Profile/);
  assert.match(source, /Restrict account/);
  assert.match(source, /Delete account/);
  assert.match(source, /Are you sure you want to Delete this healie\?/);
  assert.match(
    source,
    /This action cannot be undone\. The healie's sign-in and profile data will be removed, while historical appointment, payment, and audit records are retained\./
  );
  assert.match(hookSource, /\/api\/admin\/users/);
  assert.doesNotMatch(source, /metricsGrid/);
});
