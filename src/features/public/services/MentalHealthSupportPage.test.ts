import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const servicePageSource = readFileSync(
  join(process.cwd(), 'src/features/public/services/MentalHealthSupportPage.tsx'),
  'utf8',
);
const headerSource = readFileSync(
  join(process.cwd(), 'src/features/public/homepage/PublicSiteHeader.tsx'),
  'utf8',
);
const routeSource = readFileSync(
  join(process.cwd(), 'app/services/mental-health/page.tsx'),
  'utf8',
);

test('mental health service navigation includes hormone tracking', () => {
  assert.match(headerSource, /label: 'Mental Health & Hormone Tracking'/);
  assert.match(headerSource, /patterns across mood, energy, sleep, and your cycle/);
});

test('mental health service page presents hormone tracking without diagnostic claims', () => {
  assert.match(servicePageSource, /Mental Health & Hormone Tracking/);
  assert.match(servicePageSource, /Mental Health Check-up & Hormone Tracking/);
  assert.match(servicePageSource, /Track patterns across your cycle, mood, energy, sleep, and stress/);
  assert.match(servicePageSource, /Hormone tracking is informational and does not diagnose hormonal conditions/);
});

test('mental health service metadata includes hormone tracking', () => {
  assert.match(routeSource, /title: 'Mental Health & Hormone Tracking \| SheHealy'/);
  assert.match(routeSource, /mental health support and hormone tracking for women/i);
});
