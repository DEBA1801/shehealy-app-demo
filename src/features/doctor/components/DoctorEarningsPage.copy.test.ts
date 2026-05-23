import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(
  new URL('./DoctorEarningsPage.tsx', import.meta.url),
  'utf8'
);

test('doctor earnings copy explains payout and SheHealy platform charges', () => {
  assert.match(source, /This is the amount you will receive in your bank account\./);
  assert.match(source, /SheHealy platform charges/);
  assert.match(
    source,
    /These charges includes our commission and other platform operational\s+charges\./
  );
  assert.doesNotMatch(source, /styles\.infoTooltip/);
  assert.doesNotMatch(source, /Your 70% share after the SheHealy service charge\./);
  assert.doesNotMatch(
    source,
    /SheHealy service charge at 30% of captured consultation fees\./
  );
});

test('doctor earnings timeframe uses a select field instead of filter chips', () => {
  assert.match(source, /<select\s+className=\{styles\.input\}/);
  assert.match(source, /value=\{range\}/);
  assert.match(source, /Earnings timeframe/);
  assert.doesNotMatch(source, /styles\.filterChipActive/);
});

test('doctor earnings page routes bank setup to a dedicated bank details workspace', () => {
  assert.match(source, /Add your primary payout account/);
  assert.match(source, /Primary payout account/);
  assert.match(source, /Payouts not set up/);
  assert.match(source, /styles\.payoutSetupHeroCard/);
  assert.match(source, /styles\.payoutSetupStatusPill/);
  assert.match(source, /styles\.payoutSetupChecklist/);
  assert.match(source, /Used for doctor payouts only/);
  assert.match(source, /You can update this anytime/);
  assert.match(source, /Multiple accounts supported/);
  assert.match(source, /Add bank details/);
  assert.match(source, /Manage bank details/);
  assert.match(source, /href="\/doctor\/bank-details"/);
  assert.doesNotMatch(source, /Save bank details/);
  assert.doesNotMatch(source, /Edit details/);
});
