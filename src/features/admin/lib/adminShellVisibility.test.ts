import assert from "node:assert/strict";
import test from "node:test";

import {
  shouldBypassAdminShell,
  shouldHideAdminShell,
} from "./adminShellVisibility.ts";

test("shouldHideAdminShell hides the shell when the pathname is missing", () => {
  assert.equal(shouldHideAdminShell(null), true);
});

test("shouldHideAdminShell hides the shell on admin login routes", () => {
  assert.equal(shouldHideAdminShell("/admin/login"), true);
  assert.equal(shouldHideAdminShell("/admin/login/help"), true);
});

test("shouldHideAdminShell keeps the shell visible inside the signed-in admin area", () => {
  assert.equal(shouldHideAdminShell("/admin"), false);
  assert.equal(shouldHideAdminShell("/admin/patients"), false);
});

test("shouldBypassAdminShell removes the shell wrapper on admin login routes", () => {
  assert.equal(shouldBypassAdminShell("/admin/login"), true);
  assert.equal(shouldBypassAdminShell("/admin"), false);
});
