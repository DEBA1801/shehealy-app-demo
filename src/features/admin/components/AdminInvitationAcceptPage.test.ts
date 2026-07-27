import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const component = readFileSync(
  join(
    process.cwd(),
    'src/features/admin/components/AdminInvitationAcceptPage.tsx'
  ),
  'utf8'
);

test('admin invitation flow uses administrator-specific setup and success copy', () => {
  assert.match(component, /Set up your admin account/);
  assert.match(component, /Activate admin access/);
  assert.match(component, /Admin account created/);
  assert.match(component, /Continue to Admin Portal/);
  assert.match(component, /Admin access includes sensitive platform data/);
});

test('admin invitation flow provides distinct expired, accepted, and revoked states', () => {
  assert.match(component, /Admin invitation expired/);
  assert.match(component, /Admin account already created/);
  assert.match(component, /Admin invitation revoked/);
});

test('admin account success state is center aligned as one visual group', () => {
  assert.match(component, /styles\.stateContent\} \$\{styles\.centeredState/);
});
