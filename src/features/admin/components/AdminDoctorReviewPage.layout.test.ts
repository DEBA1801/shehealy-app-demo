import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const componentPath = path.join(
  process.cwd(),
  "src/features/admin/components/AdminDoctorReviewPage.tsx",
);

function readComponent(): string {
  return readFileSync(componentPath, "utf8");
}

test("doctor detail hero renders screenshot-style profile and pricing structure", () => {
  const component = readComponent();

  assert.match(component, /Doctor profile summary/);
  assert.match(component, /Consultation charge/);
  assert.match(component, /styles\.doctorProfileHero/);
  assert.match(component, /styles\.doctorProfileHeroMain/);
  assert.match(component, /styles\.doctorHeroFeeCard/);
  assert.match(component, /styles\.doctorHeroIdentity/);
  assert.doesNotMatch(component, /styles\.doctorHeroFeeMeta/);
});

test("doctor detail renders a weekly availability board", () => {
  const component = readComponent();

  assert.match(component, /<h2 className=\{styles\.sectionTitle\}>Availability<\/h2>/);
  assert.match(component, /Weekly booking schedule/);
  assert.match(component, /Doctor Bio/);
  assert.match(component, /styles\.availabilityBoard/);
  assert.match(component, /styles\.availabilityBoardGrid/);
  assert.match(component, /styles\.availabilityDayColumn/);
  assert.match(component, /styles\.availabilitySlotText/);
  assert.doesNotMatch(component, /Video • Asia\/Calcutta/);
});

test("doctor detail renders an audit-style readiness card and about rail", () => {
  const component = readComponent();

  assert.match(component, /Directory and compliance audit/);
  assert.match(component, /Profile Checkpoints/);
  assert.match(component, /Profile Ready/);
  assert.match(component, /Needs attention/);
  assert.doesNotMatch(component, /Ready for directory/);
  assert.match(component, /styles\.readinessAuditCard/);
  assert.match(component, /styles\.readinessAuditLayout/);
  assert.match(component, /styles\.readinessAuditChecksColumn/);
  assert.match(component, /styles\.readinessAuditWheelColumn/);
  assert.match(component, /styles\.readinessWheel/);
  assert.match(component, /styles\.readinessWheelButton/);
  assert.match(component, /styles\.readinessWheelDetail/);
  assert.match(component, /styles\.aboutRailList/);
  assert.match(component, /styles\.aboutRailItem/);
  assert.match(component, /styles\.aboutRailIcon/);
});
