import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const authPagePath = path.join(
  process.cwd(),
  "src/features/healer/components/HealerAuthPage.tsx",
);

const editorPath = path.join(
  process.cwd(),
  "src/features/healer/components/HealerProfileEditor.tsx",
);

test("healer onboarding opts into required field markers", () => {
  const authPage = readFileSync(authPagePath, "utf8");
  const editor = readFileSync(editorPath, "utf8");

  assert.match(authPage, /showRequiredFieldMarkers/);
  assert.match(editor, /The fields marked as \* are mandatory\./);
  assert.match(editor, /renderLabel\("Mobile number", true\)/);
});
