import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const componentPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminUsersPage.tsx'
);

function readComponent(): string {
  return readFileSync(componentPath, 'utf8');
}

test('user role filters include an admins pill', () => {
  const component = readComponent();

  assert.match(component, /admin: 'Admins'/);
  assert.match(component, /\['all', 'admin', 'doctor', 'patient'\] as const/);
});

test('admin users render admin-safe labels and actions', () => {
  const component = readComponent();

  assert.match(
    component,
    /return role === 'doctor' \? 'Healer' : role === 'admin' \? 'Admin' : 'Patient';/
  );
  assert.match(component, /function getProfilePath\(user: AdminUserListItem\): string \| null/);
  assert.match(component, /user\.role === 'admin'/);
  assert.match(component, /`\/admin\/healers\/\$\{user\.user_id\}`/);
  assert.match(component, /View Details/);
  assert.match(component, /activeMenuUser\.role !== 'admin' \? \(/);
  assert.match(component, /Delete this admin/);
});

test('user rows open the linked profile by default for non-admin accounts', () => {
  const component = readComponent();

  assert.match(component, /function openUserProfile\(user: AdminUserListItem\): void/);
  assert.match(component, /const profilePath = getProfilePath\(user\);/);
  assert.match(component, /if \(profilePath\) \{\s*router\.push\(profilePath\);/);
  assert.match(component, /<tr[\s\S]*?onClick=\{\(\) => openUserProfile\(user\)\}/);
});
