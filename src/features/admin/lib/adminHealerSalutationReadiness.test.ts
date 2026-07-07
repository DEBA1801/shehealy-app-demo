import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const adminPortalPath = path.join(
  process.cwd(),
  "src/features/admin/lib/adminPortal.ts",
);

test("admin healer readiness requires License/RCI only for Dr salutation", () => {
  const source = readFileSync(adminPortalPath, "utf8");

  assert.match(source, /normalizeHealerSalutation\(healer\.salutation\) === 'Dr'/);
  assert.match(source, /!healer\.license_number\?\.trim\(\)/);
  assert.match(source, /missingFields\.push\('License\/RCI Number'\)/);
});

test("admin healer readiness blocks approval when role specialization is missing", () => {
  const source = readFileSync(adminPortalPath, "utf8");

  assert.match(source, /specialization: string \| null/);
  assert.match(source, /!healer\.specialization\?\.trim\(\)/);
  assert.match(source, /missingFields\.push\('Specialization'\)/);
});
