import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const stylesheetPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminPortalPage.module.css'
);

function readStylesheet(): string {
  return readFileSync(stylesheetPath, 'utf8');
}

test('detailMetricsGrid keeps patient snapshot cards in a 2x2 layout by default', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.detailMetricsGrid\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);\s*gap:\s*16px;\s*\}/
  );
});

test('detailMetricsGrid stays two columns at the mobile breakpoint', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /@media\s*\(max-width:\s*720px\)\s*\{[\s\S]*?\.detailMetricsGrid[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/
  );
});

test('controls section defines row-based toggle styles', () => {
  const stylesheet = readStylesheet();

  assert.match(stylesheet, /\.controlRows\s*\{/);
  assert.match(stylesheet, /\.controlRow\s*\{/);
  assert.match(stylesheet, /\.controlToggle\s*\{/);
  assert.match(stylesheet, /\.controlToggleActive\s*\{/);
});

test('appointment payment column aligns with the patient and doctor details card', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.appointmentOpsColumn\s*\{[\s\S]*?align-self:\s*start;[\s\S]*?position:\s*static;[\s\S]*?\}/
  );
  assert.match(
    stylesheet,
    /\.appointmentPeoplePanel\s*\{[\s\S]*?padding:\s*0;[\s\S]*?border:\s*0;[\s\S]*?background:\s*transparent;[\s\S]*?box-shadow:\s*none;[\s\S]*?backdrop-filter:\s*none;[\s\S]*?\}/
  );
});
