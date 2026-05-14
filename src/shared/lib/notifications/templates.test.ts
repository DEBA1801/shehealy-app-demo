import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('doctor payout processed notification template is defined for payout confirmation emails', () => {
  const typesSource = readSource('src/shared/lib/notifications/types.ts');
  const templatesSource = readSource('src/shared/lib/notifications/templates.tsx');

  assert.match(typesSource, /'doctor_payout_processed'/);
  assert.match(typesSource, /doctor_payout_processed:\s*\{/);
  assert.match(templatesSource, /case 'doctor_payout_processed'/);
  assert.match(templatesSource, /transfer_reference/);
  assert.match(templatesSource, /doctor_earnings_url/);
});
