import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const componentPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminDoctorReviewPage.tsx'
);

function readComponent(): string {
  return readFileSync(componentPath, 'utf8');
}

test('doctor detail hero replaces summary cards with a profile readiness label', () => {
  const component = readComponent();

  assert.match(component, /data-tooltip=\{/);
  assert.match(component, /styles\.readinessBadgeWrap/);
  assert.match(component, /styles\.readinessBadge/);
  assert.match(component, /formatReadinessLabel\(doctorDetail\)/);
  assert.match(component, /Send reminder/);
  assert.match(component, /Reminder Sent/);
  assert.match(component, /Approve doctor/);
  assert.match(component, /styles\.heroCtaCard/);
  assert.match(component, /styles\.heroCtaSuccess/);
  assert.match(component, /styles\.heroCtaTooltipWrap/);
  assert.match(component, /styles\.heroCtaTooltipButton/);
  assert.match(component, /data-tooltip=\{/);
  assert.match(component, /detailHeroAside/);
  assert.doesNotMatch(component, /heroCtaTextArea/);
  assert.doesNotMatch(component, /Profile incomplete reminder/);
  assert.doesNotMatch(component, /Send the doctor an automatic reminder/);
  assert.doesNotMatch(component, /<article className=\{styles\.summaryCard\}>[\s\S]*?formatReadinessLabel\(doctorDetail\)/);
  assert.doesNotMatch(component, /Profile readiness/);
  assert.doesNotMatch(component, /<p className=\{styles\.summaryLabel\}>Last reviewed<\/p>/);
  assert.doesNotMatch(component, /<p className=\{styles\.summaryLabel\}>Consultation fee<\/p>/);
});

test('doctor detail removes the metric cards section', () => {
  const component = readComponent();

  assert.doesNotMatch(component, /const detailMetrics = \[/);
  assert.doesNotMatch(component, /<section className=\{styles\.detailMetricsGrid\}>/);
});

test('doctor listing details render as a compact unordered list', () => {
  const component = readComponent();

  assert.match(component, /Doctor listing details/);
  assert.match(
    component,
    /Key profile details shared by the doctor visible to the[\s\S]*?patients\./
  );
  assert.match(component, /<ul className=\{styles\.detailBulletList\}>/);
  assert.match(component, /Consultation Charges:[\s\S]*?<\/span>\{" "\}/);
  assert.match(component, /Specializations:[\s\S]*?<\/span>\{" "\}/);
  assert.match(component, /Languages:[\s\S]*?<\/span>\{" "\}/);
  assert.match(component, /Consult modes:[\s\S]*?<\/span>\{" "\}/);
  assert.match(component, /Directory status:[\s\S]*?<\/span>\{" "\}/);
  assert.match(component, /Booking Schedule:[\s\S]*?<\/span>\{" "\}/);
  assert.match(component, /Next Booking slot:[\s\S]*?<\/span>\{" "\}/);
});
