import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const cssFiles = [
  "src/features/healie/components/PortalHealerCard.module.css",
  "src/features/healie/components/HealerListingPage.module.css",
  "src/features/healie/components/HealerProfilePage.module.css",
  "src/features/healie/components/PortalHealerProfilePage.module.css",
];

const sourceFiles = [
  "src/features/healie/components/PortalHealerCard.tsx",
  "src/features/healie/components/HealerListingClient.tsx",
  "src/features/healie/components/HealerProfilePage.tsx",
  "src/features/healie/components/PortalHealerProfilePage.tsx",
];

test("public healer specialization text uses the expertise pill color scheme", () => {
  for (const file of cssFiles) {
    const css = readFileSync(path.join(process.cwd(), file), "utf8");

    assert.match(css, /\.specializationText\s*\{[\s\S]*display: inline-flex/);
    assert.match(
      css,
      /\.specializationText\s*\{[\s\S]*background: var\(--color-shehealy-accent\)/,
      `${file} should reuse the expertise pill background`,
    );
    assert.match(
      css,
      /\.specializationText\s*\{[\s\S]*color: var\(--color-shehealy-rose-text\)/,
      `${file} should reuse the expertise pill text color`,
    );
    assert.doesNotMatch(css, /\[data-specialization=/);
  }
});

test("public healer specialization no longer carries per-value color attributes", () => {
  for (const file of sourceFiles) {
    const source = readFileSync(path.join(process.cwd(), file), "utf8");

    assert.doesNotMatch(source, /data-specialization=\{healer\.specialization\}/);
  }
});

test("public healer expertise renders as comma-separated text instead of chips", () => {
  const cardSource = readFileSync(
    path.join(process.cwd(), "src/features/healie/components/PortalHealerCard.tsx"),
    "utf8",
  );
  const listingSource = readFileSync(
    path.join(process.cwd(), "src/features/healie/components/HealerListingClient.tsx"),
    "utf8",
  );
  const profileSource = readFileSync(
    path.join(process.cwd(), "src/features/healie/components/HealerProfilePage.tsx"),
    "utf8",
  );
  const portalProfileSource = readFileSync(
    path.join(process.cwd(), "src/features/healie/components/PortalHealerProfilePage.tsx"),
    "utf8",
  );

  assert.match(cardSource, /healer\.focusAreas\.join\(', '\)/);
  assert.match(listingSource, /healer\.focusAreas\.join\(', '\)/);
  assert.match(profileSource, /healer\.focusAreas\.join\(", "\)/);
  assert.match(portalProfileSource, /healer\.focusAreas\.join\(', '\)/);
  assert.doesNotMatch(cardSource, /healer\.focusAreas\.map\(\(focus/);
  assert.doesNotMatch(listingSource, /healer\.focusAreas\.map\(\(focus/);
  assert.doesNotMatch(profileSource, /healer\.focusAreas\.map\(\(focus/);
  assert.doesNotMatch(portalProfileSource, /healer\.focusAreas\.map\(\(focus/);
});
