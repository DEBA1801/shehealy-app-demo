import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('./healerDirectory.ts', import.meta.url), 'utf8');

test('public healer directory loads fresh records instead of persistent cached records', () => {
  assert.match(
    source,
    /export async function listHealers\(\): Promise<HealerRecord\[]> \{\s*return buildHealerDirectory\(\);\s*\}/
  );
});

test('healer slot loading paginates availability queries past Supabase default limits', () => {
  assert.match(source, /HEALER_SLOT_QUERY_PAGE_SIZE/);
  assert.match(
    source,
    /\.range\(offset, offset \+ HEALER_SLOT_QUERY_PAGE_SIZE - 1\)/
  );
  assert.match(source, /if \(\(data \?\? \[\]\)\.length < HEALER_SLOT_QUERY_PAGE_SIZE\)/);
});
