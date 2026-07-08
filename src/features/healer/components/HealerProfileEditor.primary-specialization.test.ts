import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const sourcePath = path.join(
  process.cwd(),
  "src/features/healer/components/HealerProfileEditor.tsx",
);
const cssPath = path.join(
  process.cwd(),
  "src/features/healer/components/HealerProfileEditor.module.css",
);

test("healer profile editor keeps primary specialization only in the clinical focus section", () => {
  const source = readFileSync(sourcePath, "utf8");

  assert.match(source, /Clinical focus and availability/);
  assert.match(source, /renderLabel\("Expertise", true\)/);
  assert.doesNotMatch(source, /renderLabel\("Mental health specializations", true\)/);
  assert.equal((source.match(/name=\"primary-specialization\"/g) ?? []).length, 1);
  assert.equal((source.match(/Primary specialization/g) ?? []).length, 0);
});

test("healer role specialization uses compact radio controls", () => {
  const source = readFileSync(sourcePath, "utf8");
  const css = readFileSync(cssPath, "utf8");

  assert.match(source, /styles\.specializationRadioGroup/);
  assert.match(source, /styles\.specializationRadioOption/);
  assert.match(
    css,
    /\.specializationRadioGroup\s*\{[\s\S]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/,
  );
  assert.match(css, /\.specializationRadioOption\s*\{[\s\S]*min-height: 44px/);
});

test("healer role specialization appears in listing before bio summary", () => {
  const source = readFileSync(sourcePath, "utf8");

  const listingIndex = source.indexOf('<p className={styles.sectionEyebrow}>Listing</p>');
  const specializationIndex = source.indexOf('renderLabel("Specialization", true)');
  const bioIndex = source.indexOf('renderLabel("Bio and services summary")');

  assert.notEqual(listingIndex, -1);
  assert.notEqual(specializationIndex, -1);
  assert.notEqual(bioIndex, -1);
  assert.ok(
    listingIndex < specializationIndex,
    "Specialization should be inside the listing section.",
  );
  assert.ok(
    specializationIndex < bioIndex,
    "Specialization should appear before the bio summary field.",
  );
});

test("healer identity row treats salutation as a compact name prefix", () => {
  const source = readFileSync(sourcePath, "utf8");
  const css = readFileSync(cssPath, "utf8");

  assert.match(source, /styles\.namePrefixRow/);
  assert.match(source, /styles\.salutationField/);
  assert.match(source, /styles\.salutationSelect/);
  assert.match(
    css,
    /\.namePrefixRow\s*\{[\s\S]*grid-template-columns: minmax\(58px, 72px\) minmax\(0, 1fr\)/,
  );
  assert.match(css, /\.namePrefixRow\s*\{[\s\S]*grid-column: 1 \/ -1/);
});
