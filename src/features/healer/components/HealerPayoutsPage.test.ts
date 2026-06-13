import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('healer payouts page includes payout history table and slider detail copy', () => {
  const source = readSource('src/features/healer/components/HealerPayoutsPage.tsx');
  const styles = readSource('src/features/healer/components/HealerPortalPage.module.css');

  assert.match(source, /Payout history and transfer details/);
  assert.match(source, /const PAYOUTS_PER_PAGE = 5/);
  assert.match(source, /Processed payout batches/);
  assert.match(source, /click any row to inspect/i);
  assert.match(source, /Page \{payouts\.page\} of \{payouts\.total_pages\}/);
  assert.match(source, /Array\.from\(\{ length: payouts\.total_pages \}/);
  assert.match(source, /Transaction ID/);
  assert.match(source, /Payout Amount/);
  assert.match(source, /Gross Amount/);
  assert.match(source, /No\. of Consultations/);
  assert.match(source, /bankSnapshotCard/);
  assert.match(source, /bankSnapshotBankName/);
  assert.match(source, /aria-label="Payout details"/);
  assert.match(source, /aria-label="Close payout details"/);
  assert.match(styles, /\.payoutTableRow/);
  assert.match(styles, /\.payoutPagination/);
  assert.match(styles, /\.payoutPaginationButtonActive/);
  assert.match(styles, /\.payoutDrawerOverlay/);
  assert.match(styles, /\.payoutDrawer/);
});
