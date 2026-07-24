import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('portal auth guards replace provider JWT errors with safe session copy', () => {
  for (const relativePath of [
    'src/features/healie/lib/healieAuth.ts',
    'src/features/healer/lib/healerAuth.ts',
    'src/features/admin/lib/adminAuth.ts',
    'app/api/auth/role/route.ts',
  ]) {
    const source = readSource(relativePath);
    assert.match(source, /SESSION_EXPIRED_MESSAGE/);
    assert.doesNotMatch(
      source,
      /error\??\.message\s*\|\|\s*['"]Your session is invalid or expired/
    );
  }
});

test('authenticated client requests clear invalid sessions on 401', () => {
  const source = readSource('src/shared/lib/clientSession.ts');

  assert.match(source, /response\.status === 401/);
  assert.match(source, /signOut\(\{ scope: 'local' \}\)/);
  assert.match(source, /clearBrowserSupabaseSessionArtifacts/);
  assert.match(source, /SESSION_EXPIRED_MESSAGE/);
});

test('logout clears browser session artifacts even when provider logout fails', () => {
  const source = readSource('src/shared/lib/clientSignOut.ts');

  assert.match(source, /clearBrowserSupabaseSessionArtifacts/);
  assert.match(source, /finally/);
});
