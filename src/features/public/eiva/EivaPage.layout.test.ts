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
