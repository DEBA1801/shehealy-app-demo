import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readAdminLoadingRoute(): string {
  return readFileSync(join(process.cwd(), 'app/admin/loading.tsx'), 'utf8');
}

test('admin route loading screen stays neutral before admin access is verified', () => {
  const source = readAdminLoadingRoute();

  assert.match(source, /AdminInlineLoader/);
  assert.doesNotMatch(source, /AuthLoadingState/);
  assert.doesNotMatch(source, /AdminPortalLoadingState/);
});
