import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(
  new URL('./DoctorBankDetailsPage.tsx', import.meta.url),
  'utf8'
);

test('doctor bank details page frames payout setup as a dedicated required workflow', () => {
  assert.match(source, /Add your bank account for payouts/);
  assert.match(source, /This is where SheHealy will send your payout payments\./);
  assert.match(source, /Complete payout setup/);
  assert.match(source, /Save bank details/);
  assert.match(source, /Update bank details/);
});

test('doctor bank details page keeps the bank account form fields together', () => {
  assert.match(source, /Account holder name/);
  assert.match(source, /Account number/);
  assert.match(source, /IFSC code/);
  assert.match(source, /Bank name/);
  assert.match(source, /Account type/);
});

test('doctor bank details page uses a two-column layout with a view-only saved accounts column', () => {
  assert.match(source, /Saved bank accounts/);
  assert.match(source, /Primary payout account/);
  assert.match(source, /account\.is_primary \? styles\.bankAccountCardPrimary : ''/);
  assert.match(source, /Make primary/);
  assert.match(source, /Delete bank account/);
  assert.match(source, /Choose a new primary account before deleting this one/);
  assert.match(source, /className=\{styles\.bankDetailsLayout\}/);
  assert.match(source, /styles\.bankPrimaryBadge/);
});
