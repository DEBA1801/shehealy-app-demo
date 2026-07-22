import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const eivaPageSource = readFileSync(
  new URL('../../../app/eiva/page.tsx', import.meta.url),
  'utf8',
);
const rootLoadingSource = readFileSync(
  new URL('../../../app/loading.tsx', import.meta.url),
  'utf8',
);

test('EIVA uses the product-stage browser tab title', () => {
  assert.match(
    eivaPageSource,
    /title: 'EIVA — Your AI Emotional Companion \| SheHealy'/,
  );
});

test('the global loading state does not render preparation banner copy', () => {
  assert.doesNotMatch(
    rootLoadingSource,
    /Preparing the latest content, care pathways, and support resources/i,
  );
});
