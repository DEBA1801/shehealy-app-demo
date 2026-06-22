import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const protectedRoutes = [
  'app/api/healer/dashboard/route.ts',
  'app/api/healer/me/route.ts',
];

test('authenticated healer APIs explicitly forbid shared caching', () => {
  for (const route of protectedRoutes) {
    const source = readFileSync(route, 'utf8');

    assert.doesNotMatch(source, /public,\s*s-maxage/i, route);
    assert.match(source, /private,\s*no-store/i, route);
    assert.match(source, /Vary["']?\s*:\s*["']Authorization/i, route);
  }
});
