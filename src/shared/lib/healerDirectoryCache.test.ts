import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('./healerDirectory.ts', import.meta.url), 'utf8');

test('public healer directory loads fresh records instead of persistent cached records', () => {
  assert.match(
    source,
    /export async function listHealers\(\s*options: ListHealersOptions = \{},\s*\): Promise<HealerRecord\[]> \{\s*return buildHealerDirectory\(options\);\s*\}/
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

test('healer directory only loads the earliest bookable slot for each healer', () => {
  assert.match(source, /limitPerHealer\?: number/);
  assert.match(
    source,
    /return hydrateHealerRecords\(healerProfiles, \{ limitPerHealer: 1 \}\)/
  );
  assert.match(source, /\.limit\(limitPerHealer\)/);
});

test('public healer directory exposes the role specialization separately from expertise tags', () => {
  assert.match(source, /specialization: HealerSpecialization \| null/);
  assert.match(source, /expertise: string/);
  assert.match(source, /formatHealerSpecialization\(profile\.specialization\)/);
});

test('healer profile requests deduplicate metadata and page data loading', () => {
  assert.match(source, /export const getHealerById = cache\(/);
});

test('healer profile loads its recurring schedule alongside profile hydration', () => {
  assert.match(
    source,
    /Promise\.all\(\[\s*hydrateHealerRecords\(\[healerProfile\], options\),\s*getHealerRecurringAvailabilityRule\(healerProfile\.user_id\),\s*\]\)/
  );
});
