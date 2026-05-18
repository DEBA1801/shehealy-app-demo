import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readRoute(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('doctor payout collection route requires doctor auth and loads payout history', () => {
  const source = readRoute('app/api/doctor/payouts/route.ts');

  assert.match(source, /export async function GET/);
  assert.match(source, /requireAuthenticatedDoctorFromRequest\(request\)/);
  assert.match(source, /listDoctorPayouts/);
});

test('doctor payout detail route requires doctor auth and returns not found errors', () => {
  const source = readRoute('app/api/doctor/payouts/[payoutId]/route.ts');

  assert.match(source, /export async function GET/);
  assert.match(source, /requireAuthenticatedDoctorFromRequest\(request\)/);
  assert.match(source, /getDoctorPayoutDetail/);
  assert.match(source, /Doctor payout not found\./);
});
