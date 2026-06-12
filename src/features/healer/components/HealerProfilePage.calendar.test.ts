import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const projectRoot = process.cwd();
const componentPath = join(
  projectRoot,
  'src/features/healer/components/HealerProfilePage.tsx'
);
const stylesheetPath = join(
  projectRoot,
  'src/features/healer/components/HealerProfilePage.module.css'
);

function readComponent(): string {
  return readFileSync(componentPath, 'utf8');
}

function readStylesheet(): string {
  return readFileSync(stylesheetPath, 'utf8');
}

test('google calendar profile card hides stale account metadata when disconnected', () => {
  const component = readComponent();

  assert.match(
    component,
    /const showGoogleCalendarAccountEmail =\s*calendarConnected &&\s*Boolean\(googleCalendarAccountEmail\)/
  );
  assert.match(
    component,
    /const selectedCalendarName = calendarConnected\s*\?\s*\(/
  );
});

test('google calendar profile card uses one action slot for connect or connected status', () => {
  const component = readComponent();

  assert.match(component, /<span>Connect Calendar<\/span>/);
  assert.doesNotMatch(component, /Connect Google/);
  assert.match(component, /styles\.calendarConnectedStatusPill/);
  assert.match(component, /aria-label="Google Calendar connected"/);
  assert.equal(
    component.match(/\{calendarStatusLabel\}/g)?.length ?? 0,
    1
  );
});

test('google calendar profile card keeps the surface neutral and color-codes only the status pill', () => {
  const component = readComponent();
  const stylesheet = readStylesheet();

  assert.doesNotMatch(component, /styles\.calendarCardConnected/);
  assert.doesNotMatch(component, /styles\.calendarCardNeutral/);
  assert.match(
    stylesheet,
    /\.calendarCard\s*\{[\s\S]*?background:\s*var\(--color-shehealy-surface-card\);/
  );
  assert.doesNotMatch(stylesheet, /\.calendarCardConnected\s*\{/);
  assert.doesNotMatch(stylesheet, /\.calendarCardNeutral\s*\{/);
  assert.match(
    stylesheet,
    /\.calendarConnectedStatusPill\s*\{[\s\S]*?var\(--color-shehealy-success-text\)/
  );
});
