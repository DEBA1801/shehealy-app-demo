import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const eivaPageSource = readFileSync(
  new URL('../../../app/eiva/page.tsx', import.meta.url),
  'utf8',
);
const rootLoadingSource = readFileSync(
  new URL('../../../app/loading.tsx', import.meta.url),
  'utf8',
);
const footerSource = readFileSync(
  new URL('../../features/public/homepage/MinimalFooter.tsx', import.meta.url),
  'utf8',
);
const eivaLandingSource = readFileSync(
  new URL('../../features/public/eiva/EivaPage.tsx', import.meta.url),
  'utf8',
);

test('EIVA uses a product-stage browser tab title', () => {
  assert.match(
    eivaPageSource,
    /title:\s*["']EIVA — .+ \| SheHealy["']/,
  );
  assert.doesNotMatch(eivaPageSource, /title:\s*["'][^"'\n]*\bConcept\b/i);
});

test('the global loading state does not render preparation banner copy', () => {
  assert.doesNotMatch(
    rootLoadingSource,
    /Preparing the latest content, care pathways, and support resources/i,
  );
});

test('the public footer uses consistent sentence case', () => {
  assert.match(footerSource, /Founded in 2025 by Dr\. Geetika and Dr\. Devesh Rawat/);
  assert.doesNotMatch(footerSource, /\b(?:By|Committed|Empathetic|Mental Health And Emotional Care)\b/);
});

test('the EIVA page displays clinical and screening boundaries', () => {
  assert.match(eivaLandingSource, /Clinical disclaimer/);
  assert.match(eivaLandingSource, /PHQ-9/);
  assert.match(eivaLandingSource, /GAD-7/);
  assert.match(eivaLandingSource, /not a substitute for/);
  assert.match(eivaLandingSource, /do not diagnose, treat/);
  assert.match(eivaLandingSource, /Mental[\s\n]+Healthcare Act, 2017/);
  assert.match(eivaLandingSource, /Telemedicine Practice Guidelines,[\s\n]+2020/);
});
