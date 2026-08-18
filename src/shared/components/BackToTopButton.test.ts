import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const componentSource = readFileSync(
  join(process.cwd(), 'src/shared/components/BackToTopButton.tsx'),
  'utf8',
);
const stylesSource = readFileSync(
  join(process.cwd(), 'src/shared/components/BackToTopButton.module.css'),
  'utf8',
);
const rootLayoutSource = readFileSync(
  join(process.cwd(), 'app/layout.tsx'),
  'utf8',
);

test('back-to-top control is mounted globally and appears after scrolling', () => {
  assert.match(rootLayoutSource, /<BackToTopButton \/>/);
  assert.match(componentSource, /window\.scrollY > VISIBILITY_THRESHOLD/);
  assert.match(componentSource, /addEventListener\('scroll'.*passive: true/);
  assert.match(componentSource, /aria-label="Back to top"/);
});

test('back-to-top control supports reduced motion and mobile portal navigation', () => {
  assert.match(componentSource, /prefers-reduced-motion: reduce/);
  assert.match(componentSource, /event\.currentTarget\.blur\(\)/);
  assert.match(componentSource, /prefersReducedMotion \? 'auto' : 'smooth'/);
  assert.match(stylesSource, /@media \(max-width: 1100px\)[\s\S]*bottom: 98px/);
  assert.match(stylesSource, /@media \(prefers-reduced-motion: reduce\)/);
});
