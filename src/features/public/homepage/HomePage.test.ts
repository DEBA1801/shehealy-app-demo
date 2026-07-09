import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const homePageSource = readFileSync(join(process.cwd(), "app/page.tsx"), "utf8");

test("homepage requests only the latest 8 healers for the expert care section", () => {
  assert.match(homePageSource, /const HOMEPAGE_EXPERT_HEALER_LIMIT = 8;/);
  assert.match(
    homePageSource,
    /listHealers\(\{\s*limit:\s*HOMEPAGE_EXPERT_HEALER_LIMIT\s*\}\)/,
  );
  assert.match(homePageSource, /<ExpertCareSection healers=\{healers\} \/>/);
});
