import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

test('client session lookup has a timeout so auth pages do not stay loading forever', () => {
  const source = readFileSync(
    join(process.cwd(), 'src/shared/lib/clientSession.ts'),
    'utf8',
  );

  assert.match(source, /withTimeout\(supabase\.auth\.getSession\(\), 15000\)/);
  assert.match(source, /setCachedSession\(null\)/);
  assert.match(source, /export function clearClientSessionCache\(\): void/);
  assert.match(source, /inFlightAuthedJsonRequests\.clear\(\)/);
});
