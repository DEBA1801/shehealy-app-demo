import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { isLegalContentApproved } from './legalContent.ts';

test('legal content remains disabled unless explicitly approved', () => {
  assert.equal(isLegalContentApproved({}), false);
  assert.equal(isLegalContentApproved({ LEGAL_CONTENT_APPROVED: 'false' }), false);
  assert.equal(isLegalContentApproved({ LEGAL_CONTENT_APPROVED: 'true' }), true);
});

test('legal document routes evaluate approval at request time', () => {
  const routes = [
    'app/privacy-policy/page.tsx',
    'app/term-of-use/page.tsx',
    'app/terms-and-conditions/page.tsx',
    'app/refund-policy/page.tsx',
    'app/refunds/page.tsx',
    'app/ai-consent/page.tsx',
    'app/donation-policy/page.tsx',
  ];

  for (const route of routes) {
    assert.match(readFileSync(route, 'utf8'), /dynamic = 'force-dynamic'/);
  }
});

test('disabled legal routes are rejected before React streaming begins', () => {
  const source = readFileSync('proxy.ts', 'utf8');

  assert.match(source, /isLegalContentApproved/);
  assert.match(source, /status: 404/);
  assert.doesNotMatch(source, /\/privacy/);
  assert.doesNotMatch(source, /\/terms/);
  assert.match(source, /\/donation-policy/);
});
