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

test("healer profile editor makes License/RCI mandatory only for Dr salutation", () => {
  const editor = readFileSync(editorPath, "utf8");

  assert.match(editor, /HEALER_SALUTATION_OPTIONS/);
  assert.match(editor, /salutation === "Dr"/);
  assert.match(editor, /renderLabel\("License\/RCI Number", value\.salutation === "Dr"\)/);
  assert.match(editor, /License\/RCI Number is required when using Dr\./);
});

test("healer onboarding API validates License/RCI for Dr salutation", () => {
  const route = readFileSync(
    path.join(process.cwd(), "app/api/healer/onboarding/route.ts"),
    "utf8",
  );

  assert.match(route, /salutation\?: unknown/);
  assert.match(route, /normalizeHealerSalutation/);
  assert.match(route, /salutation === 'Dr' && !licenseNumber/);
  assert.match(route, /License\/RCI Number is required when using Dr\./);
});

test("healer onboarding requires the new role specialization", () => {
  const authPage = readFileSync(authPagePath, "utf8");
  const editor = readFileSync(editorPath, "utf8");
  const route = readFileSync(
    path.join(process.cwd(), "app/api/healer/onboarding/route.ts"),
    "utf8",
  );

  assert.match(editor, /HEALER_SPECIALIZATION_OPTIONS/);
  assert.match(editor, /renderLabel\("Specialization", true\)/);
  assert.match(editor, /Please select your specialization\./);
  assert.match(authPage, /specialization: value\.specialization/);
  assert.match(route, /specialization\?: unknown/);
  assert.match(route, /normalizeHealerSpecialization/);
  assert.match(route, /Please select your specialization\./);
});
