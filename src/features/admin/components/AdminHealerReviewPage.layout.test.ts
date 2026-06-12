import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const componentPath = path.join(
  process.cwd(),
  "src/features/admin/components/AdminHealerReviewPage.tsx",
);

function readComponent(): string {
  return readFileSync(componentPath, "utf8");
}

test("doctor detail hero renders screenshot-style profile and pricing structure", () => {
  const component = readComponent();

  assert.match(component, /Healer profile summary/);
  assert.match(component, /Consultation charge/);
  assert.match(component, /styles\.doctorProfileHero/);
  assert.match(component, /styles\.doctorProfileHeroMain/);
  assert.match(component, /styles\.doctorHeroFeeCard/);
  assert.match(component, /styles\.doctorHeroIdentity/);
  assert.doesNotMatch(component, /styles\.doctorHeroFeeMeta/);
});

test("doctor detail renders a weekly availability board", () => {
  const component = readComponent();

  assert.match(component, /<h2 className=\{styles\.sectionTitle\}>Healer Availability<\/h2>/);
  assert.match(component, /Weekly booking schedule/);
  assert.match(component, /Healer Bio/);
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
  assert.match(component, /readinessAudit\.statusLabel/);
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

test("doctor detail renders a simple approval-focused admin review card", () => {
  const component = readComponent();

  assert.match(component, /Review healer profile/);
  assert.match(component, /Approval status/);
  assert.match(component, /Approve healer/);
  assert.match(component, /Restrict healer/);
  assert.match(component, /This healer is ready to be approved for directory visibility and booking\./);
  assert.match(component, /styles\.reviewDecisionCard/);
  assert.match(component, /styles\.reviewDecisionSummary/);
  assert.match(component, /styles\.reviewDecisionCta/);
  assert.match(component, /styles\.reviewDecisionMeta/);
  assert.match(component, /styles\.reviewDecisionSecondaryActions/);
  assert.doesNotMatch(component, /styles\.reviewActionGrid/);
});
