import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const homePageSource = readFileSync(join(process.cwd(), "app/page.tsx"), "utf8");
const heroSectionSource = readFileSync(
  join(process.cwd(), "src/features/public/homepage/HeroSection.tsx"),
  "utf8",
);
const supportSectionSource = readFileSync(
  join(process.cwd(), "src/features/public/homepage/WhatSheHealyDoesSection.tsx"),
  "utf8",
);
const eivaShowcaseSource = readFileSync(
  join(process.cwd(), "src/features/public/homepage/EivaShowcaseSection.tsx"),
  "utf8",
);
const approachSectionSource = readFileSync(
  join(process.cwd(), "src/features/public/homepage/ApproachSection.tsx"),
  "utf8",
);

test("homepage requests only the latest 8 healers for the expert care section", () => {
  assert.match(homePageSource, /const HOMEPAGE_EXPERT_HEALER_LIMIT = 8;/);
  assert.match(
    homePageSource,
    /listHealers\(\{\s*limit:\s*HOMEPAGE_EXPERT_HEALER_LIMIT\s*\}\)/,
  );
  assert.match(homePageSource, /<ExpertCareSection healers=\{healers\} \/>/);
});

test("homepage hero centers mobile content and keeps both CTAs on one row", () => {
  assert.match(
    heroSectionSource,
    /flex min-w-0 w-full flex-col items-center text-center lg:order-1 lg:block lg:text-left/,
  );
  assert.match(
    heroSectionSource,
    /grid w-full grid-cols-2 gap-3 lg:flex lg:w-auto lg:gap-4/,
  );
  assert.match(heroSectionSource, /-mt-4 grid min-w-0 flex-1 items-center/);
  assert.match(heroSectionSource, /gap-y-4 pb-8 lg:justify-start lg:pb-0/);
  assert.match(
    heroSectionSource,
    /inline-flex w-full.*whitespace-nowrap.*lg:w-auto/,
  );
  assert.doesNotMatch(heroSectionSource, /w-\[calc\(100vw-2rem\)\]/);
});

test("homepage presents hormone tracking across support, EIVA, and healing approaches", () => {
  assert.match(supportSectionSource, /Mental Health & Hormone Tracking/);
  assert.match(
    supportSectionSource,
    /patterns in mood, energy, sleep, and your cycle/,
  );
  assert.match(eivaShowcaseSource, /title: "Hormone Tracking"/);
  assert.match(eivaShowcaseSource, /features\.length/);
  assert.match(eivaShowcaseSource, /useReducedMotion/);
  assert.match(approachSectionSource, /Preventive & Hormonal Wellness/);
  assert.match(approachSectionSource, /using hormone tracking to reveal patterns/);
});
