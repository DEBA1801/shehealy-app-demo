import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readRoute(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('admin doctor payout collection route requires admin auth for list and create', () => {
  const source = readRoute('app/api/admin/healer-payouts/route.ts');

  assert.match(source, /export async function GET/);
  assert.match(source, /export async function POST/);
  assert.match(source, /requireAdminUserFromRequest\(request\)/);
  assert.match(source, /normalizeAdminHealerPayoutCreateInput/);
});

test('admin doctor payout eligible route requires doctor_user_id and admin auth', () => {
  const source = readRoute('app/api/admin/healer-payouts/eligible/route.ts');

  assert.match(source, /doctor_user_id is required\./);
  assert.match(source, /requireAdminUserFromRequest\(request\)/);
  assert.match(source, /getEligibleAdminHealerPayoutPayments/);
});

test('admin doctor payout detail route supports view and manual transfer actions', () => {
  const source = readRoute('app/api/admin/healer-payouts/[payoutId]/route.ts');

  assert.match(source, /export async function GET/);
  assert.match(source, /export async function PATCH/);
  assert.match(source, /normalizeAdminHealerPayoutMutationInput/);
  assert.match(source, /updateAdminHealerPayoutBatch/);
});
