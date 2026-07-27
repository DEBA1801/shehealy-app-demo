import assert from "node:assert/strict";
import test from "node:test";

import {
  shouldRenderAdminShellChrome,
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

test("shouldHideAdminShell hides the shell on public admin invitation routes", () => {
  assert.equal(shouldHideAdminShell("/admin/invite/secure-token"), true);
});

test("shouldHideAdminShell keeps the shell visible inside the signed-in admin area", () => {
  assert.equal(shouldHideAdminShell("/admin"), false);
  assert.equal(shouldHideAdminShell("/admin/healies"), false);
});

test("shouldBypassAdminShell removes the shell wrapper on admin login routes", () => {
  assert.equal(shouldBypassAdminShell("/admin/login"), true);
  assert.equal(shouldBypassAdminShell("/healie"), true);
  assert.equal(shouldBypassAdminShell("/admin"), false);
});

test("shouldRenderAdminShellChrome hides protected admin chrome until verification completes", () => {
  assert.equal(
    shouldRenderAdminShellChrome({
      pathname: "/admin",
      hasVerifiedAdminSession: false,
    }),
    false,
  );
  assert.equal(
    shouldRenderAdminShellChrome({
      pathname: "/admin/healies",
      hasVerifiedAdminSession: false,
    }),
    false,
  );
  assert.equal(
    shouldRenderAdminShellChrome({
      pathname: "/admin",
      hasVerifiedAdminSession: true,
    }),
    true,
  );
});

test("shouldRenderAdminShellChrome never renders chrome on admin login routes", () => {
  assert.equal(
    shouldRenderAdminShellChrome({
      pathname: "/admin/login",
      hasVerifiedAdminSession: true,
    }),
    false,
  );
});

test("admin shell session verification is skipped after an admin session is verified", async () => {
  const visibility = (await import("./adminShellVisibility.ts")) as typeof import("./adminShellVisibility.ts") & {
    shouldVerifyAdminShellAccess?: (params: {
      pathname: string | null | undefined;
      hasVerifiedAdminSession: boolean;
    }) => boolean;
  };

  assert.equal(
    visibility.shouldVerifyAdminShellAccess?.({
      pathname: "/admin",
      hasVerifiedAdminSession: false,
    }),
    true,
  );
  assert.equal(
    visibility.shouldVerifyAdminShellAccess?.({
      pathname: "/admin/healies",
      hasVerifiedAdminSession: true,
    }),
    false,
  );
  assert.equal(
    visibility.shouldVerifyAdminShellAccess?.({
      pathname: "/admin/login",
      hasVerifiedAdminSession: false,
    }),
    false,
  );
});
