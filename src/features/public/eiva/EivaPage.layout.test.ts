import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const componentPath = path.join(
  process.cwd(),
  'src/features/public/eiva/EivaPage.tsx',
);

function readComponent(): string {
  return readFileSync(componentPath, 'utf8');
}

test('eiva page preserves the complete product story', () => {
  const component = readComponent();

  assert.match(component, /Introducing Eiva/);
  assert.match(component, /Meet Eiva\./);
  assert.match(component, /It&apos;s okay to feel everything\./);
  assert.match(component, /How are you feeling today\?/);
  assert.match(component, /What makes Eiva different\?/);
  assert.match(component, /Imagine having a companion who remembers\./);
  assert.match(component, /Built Responsibly/);
  assert.match(component, /The future of support may feel a little more personal\./);
});

test('eiva hero uses a responsive editorial composition', () => {
  const component = readComponent();

  assert.match(
    component,
    /grid items-center gap-10 pt-8 lg:grid-cols-\[0\.92fr_1\.08fr\]/,
  );
  assert.match(component, /text-center lg:mx-0 lg:text-left/);
  assert.match(component, /relative aspect-\[5\/4\] overflow-hidden/);
  assert.match(
    component,
    /mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start/,
  );
  assert.match(component, /max-w-\[38rem\]/);
});

test('eiva uses varied compact editorial sections', () => {
  const component = readComponent();

  assert.match(component, /max-w-7xl gap-10 lg:grid-cols-\[0\.9fr_1\.1fr\]/);
  assert.match(component, /grid grid-cols-\[1\.08fr_0\.92fr\]/);
  assert.match(component, /h-\[30rem\] flex-col/);
  assert.match(component, /lg:grid-cols-\[0\.88fr_1\.12fr\]/);
  assert.match(component, /grid sm:grid-cols-2/);
  assert.match(component, /max-w-\[25rem\]/);
  assert.match(component, /grid gap-6 md:grid-cols-2/);
  assert.match(component, /max-h-\[calc\(100vh-2rem\)\].*overflow-y-auto/);
});

test('eiva preserves accessible interactions and restrained motion', () => {
  const component = readComponent();

  assert.match(component, /useReducedMotion/);
  assert.match(component, /aria-pressed=\{selected\}/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /aria-labelledby="eiva-clinical-disclaimer-title"/);
  assert.match(component, /focus-visible:ring-2/);
});

test('eiva uses the shared SheHealy display typography', () => {
  const component = readComponent();

  assert.match(component, /<h1 className="mt-6 font-display/);
  assert.match(component, /<h2 className="mt-4 font-display text-4xl/);
  assert.match(component, /<h3 className="mt-4 font-display text-lg/);
});
