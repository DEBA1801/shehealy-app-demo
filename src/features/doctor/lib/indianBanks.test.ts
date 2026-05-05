import assert from 'node:assert/strict';
import test from 'node:test';

const {
  INDIAN_BANK_OPTIONS,
  getBankNameForIfsc,
} = await import('./indianBanks.ts');

test('INDIAN_BANK_OPTIONS includes common Indian scheduled banks', () => {
  const bankNames = INDIAN_BANK_OPTIONS.map((bank) => bank.name);

  assert.ok(bankNames.includes('HDFC Bank Limited'));
  assert.ok(bankNames.includes('State Bank of India'));
  assert.ok(bankNames.includes('ICICI Bank Limited'));
  assert.ok(bankNames.includes('Axis Bank Limited'));
});

test('getBankNameForIfsc resolves bank names from IFSC prefixes', () => {
  assert.equal(getBankNameForIfsc('hdfc0001234'), 'HDFC Bank Limited');
  assert.equal(getBankNameForIfsc('SBIN0000001'), 'State Bank of India');
  assert.equal(getBankNameForIfsc(' icic0004567 '), 'ICICI Bank Limited');
});

test('getBankNameForIfsc returns null for incomplete or unknown IFSC values', () => {
  assert.equal(getBankNameForIfsc('HDFC'), null);
  assert.equal(getBankNameForIfsc('ZZZZ0001234'), null);
  assert.equal(getBankNameForIfsc(null), null);
});
