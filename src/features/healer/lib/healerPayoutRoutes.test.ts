import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readRoute(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('healer payout collection route requires healer auth and loads payout history', () => {
  const source = readRoute('app/api/healer/payouts/route.ts');

  assert.match(source, /export async function GET/);
  assert.match(source, /requireAuthenticatedHealerFromRequest\(request\)/);
  assert.match(source, /listHealerPayouts/);
});

test('healer payout detail route requires healer auth and returns not found errors', () => {
  const source = readRoute('app/api/healer/payouts/[payoutId]/route.ts');

  assert.match(source, /export async function GET/);
  assert.match(source, /requireAuthenticatedHealerFromRequest\(request\)/);
  assert.match(source, /getHealerPayoutDetail/);
  assert.match(source, /Healer payout not found\./);
});
