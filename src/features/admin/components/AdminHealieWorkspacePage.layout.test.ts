import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const componentPath = path.join(
  process.cwd(),
  "src/features/admin/components/AdminHealieWorkspacePage.tsx",
);

const stylesheetPath = path.join(
  process.cwd(),
  "src/features/admin/components/AdminPortalPage.module.css",
);

function readComponent(): string {
  return readFileSync(componentPath, "utf8");
}

function readStylesheet(): string {
  return readFileSync(stylesheetPath, "utf8");
}

test("overview controls panel uses a full-row layout class", () => {
  const component = readComponent();

  assert.match(
    component,
    /<section\s+className=\{`\$\{styles\.panel\} \$\{styles\.detailFullRowPanel\}`\.trim\(\)\}\s*>[\s\S]*?<div className=\{styles\.controlRows\}>/,
  );
});

test("overview controls panel renders switch-style controls with explicit Healie labels", () => {
  const component = readComponent();

  assert.match(component, /Allow Healie access/);
  assert.match(component, /Allow bookings/);
  assert.match(component, /Allow Eiva chat/);
  assert.match(component, /Require manual review/);
  assert.match(component, /Flag duplicate account/);
  assert.match(component, /role="switch"/);
});

test("overview controls panel exposes a bottom-right delete user action", () => {
  const component = readComponent();

  assert.match(component, /Delete user/);
  assert.match(component, /deleteActionsRow/);
  assert.match(component, /kind: "delete_user"/);
  assert.match(component, /This action is permanent/);
  assert.match(
    component,
    /The healie's sign-in and[\s\S]*?profile data will be removed[\s\S]*?Historical appointment,[\s\S]*?payment, and audit records will be retained\./,
  );
});

test("detailFullRowPanel spans the full detail grid width", () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.detailFullRowPanel\s*\{\s*grid-column:\s*1\s*\/\s*-1;\s*\}/,
  );
});
