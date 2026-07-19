import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const listingSource = readFileSync(
  new URL('./HealerListingClient.tsx', import.meta.url),
  'utf8'
);
const loadingSource = readFileSync(
  new URL('../../../../app/healers/[healerId]/loading.tsx', import.meta.url),
  'utf8'
);

test('public healer cards show immediate navigation feedback', () => {
  assert.match(listingSource, /onNavigate=\{\(\) => setPendingHealerId\(healer\.id\)\}/);
  assert.match(listingSource, /className=\{styles\.navigationLoadingOverlay\}/);
  assert.match(listingSource, /aria-label="Loading healer profile"/);
});

test('public healer profile route has a spinner-only loading boundary', () => {
  assert.match(loadingSource, /SimpleSpinnerLoadingState/);
  assert.doesNotMatch(loadingSource, /Skeleton|Preparing|LoadingHero/);
});

test('pagination page numbers use dedicated circular controls', () => {
  assert.match(listingSource, /styles\.paginationPageBtn/);
  assert.match(listingSource, /aria-current=\{page === currentPage \? 'page' : undefined\}/);
});
