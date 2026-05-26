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
    /return role === 'doctor' \? 'Doctor' : role === 'admin' \? 'Admin' : 'Patient';/
  );
  assert.match(component, /function getProfilePath\(user: AdminUserListItem\): string \| null/);
  assert.match(component, /user\.role === 'admin'/);
  assert.match(component, /View Details/);
  assert.match(component, /activeMenuUser\.role !== 'admin' \? \(/);
  assert.match(component, /Delete this admin/);
});
