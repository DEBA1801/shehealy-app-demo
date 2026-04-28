import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const stylesheetPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminPortalPage.module.css'
);
const appointmentDetailPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminAppointmentDetailPage.tsx'
);

function readStylesheet(): string {
  return readFileSync(stylesheetPath, 'utf8');
}

function readAppointmentDetailPage(): string {
  return readFileSync(appointmentDetailPath, 'utf8');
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

test('cancellation case renders as expandable action rows', () => {
  const component = readAppointmentDetailPage();
  const stylesheet = readStylesheet();

  assert.match(component, /styles\.cancellationCaseCard/);
  assert.match(component, /cancellationActionRows/);
  assert.match(component, /expandedCancellationRowId/);
  assert.match(component, /Patient requested cancellation/);
  assert.match(component, /Admin approved cancellation/);
  assert.match(component, /aria-expanded/);
  assert.match(component, /row\.reason \?/);
  assert.doesNotMatch(component, /styles\.cancellationUpdateCard/);
  assert.match(stylesheet, /\.cancellationCaseCard\s*\{/);
  assert.match(stylesheet, /\.cancellationActionList\s*\{/);
  assert.match(stylesheet, /\.cancellationActionRowButton\s*\{/);
});

test('cancellation action rows use balanced compact spacing', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.cancellationActionRowButton,\s*\.cancellationActionRowStatic\s*\{[\s\S]*?padding:\s*14px 16px;/
  );
  assert.match(
    stylesheet,
    /\.cancellationActionRowStatic\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*center;/
  );
  assert.match(
    stylesheet,
    /\.cancellationActionReason\s*\{[\s\S]*?margin:\s*-2px 16px 14px;[\s\S]*?padding:\s*12px 14px;[\s\S]*?border-left:\s*2px solid rgba\(251,\s*191,\s*36,\s*0\.45\);/
  );
});

test('cancellation next-step copy stays readable on the dark admin surface', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.cancellationCaseActions\s+\.manualPaymentTitle\s*\{[\s\S]*?color:\s*var\(--admin-text-strong\);/
  );
  assert.match(
    stylesheet,
    /\.cancellationCaseActions\s+\.manualPaymentBody\s*\{[\s\S]*?color:\s*var\(--admin-text-soft\);/
  );
});

test('cancellation refund action uses patient-facing refund copy', () => {
  const component = readAppointmentDetailPage();

  assert.match(component, /Record a refund/);
  assert.match(component, /Refund details/);
  assert.doesNotMatch(component, /Record refund status/);
  assert.doesNotMatch(component, /No refund audit yet/);
});
