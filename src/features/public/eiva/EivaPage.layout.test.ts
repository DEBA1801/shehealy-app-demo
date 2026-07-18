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

test('eiva page matches the screenshot section structure', () => {
  const component = readComponent();

  assert.match(component, /Introducing Eiva/);
  assert.match(component, /Meet Eiva\./);
  assert.match(component, /It&apos;s okay to feel everything\./);
  assert.match(component, /How are you feeling today\?/);
  assert.match(component, /What makes Eiva different\?/);
  assert.match(component, /Imagine having a companion who remembers\./);
  assert.match(component, /Built carefully\. For people\./);
  assert.match(component, /The future of support may feel a little more personal\./);
});

test('eiva hero uses a centered, overflow-safe mobile layout', () => {
  const component = readComponent();

  assert.match(
    component,
    /-mt-4 grid min-w-0 items-center gap-2.*lg:mt-0/,
  );
  assert.match(
    component,
    /flex min-w-0 w-full max-w-xl flex-col items-center pb-4 text-center.*lg:pb-20 lg:text-left/,
  );
  assert.match(
    component,
    /grid w-full grid-cols-2 gap-3 lg:flex lg:w-auto lg:gap-4/,
  );
  assert.match(
    component,
    /absolute bottom-0 w-full max-w-none.*lg:w-\[135%\]/,
  );
  assert.doesNotMatch(component, /w-\[110%\]/);
});

test('eiva sections use compact, consistent mobile layouts', () => {
  const component = readComponent();

  assert.match(component, /px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-24/);
  assert.match(component, /h-\[32rem\].*sm:h-\[36rem\]/);
  assert.match(component, /max-w-\[14rem\].*sm:max-w-\[24rem\]/);
  assert.match(
    component,
    /max-w-\[14rem\].*sm:max-w-\[24rem\].*lg:max-w-\[36rem\]/,
  );
  assert.match(component, /mt-8 grid grid-cols-2 gap-3 lg:flex lg:gap-4/);
  assert.match(component, /max-h-\[calc\(100vh-2rem\)\].*overflow-y-auto/);
  assert.match(component, /w-\[calc\(100%_-_2rem\)\].*min-w-0/);
  assert.doesNotMatch(component, /min-w-\[320px\]/);
});

test('eiva keeps the shared SheHealy display typography for headings', () => {
  const component = readComponent();

  assert.match(component, /<h2 className="mt-5 font-display text-4xl/);
  assert.match(component, /<h3 className="mt-6 font-display text-2xl/);
  assert.match(component, /<h2 className="mt-3 font-display text-4xl/);
  assert.match(component, /<h2 className="mt-6 font-display text-4xl/);
});
