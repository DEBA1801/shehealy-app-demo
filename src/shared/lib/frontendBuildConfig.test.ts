import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const projectRoot = join(import.meta.dirname, '../../..');

function readProjectFile(path: string) {
  return readFileSync(join(projectRoot, path), 'utf8');
}

test('Vercel receives the PostCSS configuration required to compile Tailwind', () => {
  const gitignore = readProjectFile('.gitignore');
  const vercelignore = readProjectFile('.vercelignore');
  const postcssConfig = readProjectFile('postcss.config.mjs');

  assert.doesNotMatch(gitignore, /^\/?postcss\.config\.mjs$/m);
  assert.doesNotMatch(vercelignore, /^\/?postcss\.config\.mjs$/m);
  assert.match(postcssConfig, /['"]@tailwindcss\/postcss['"]/);
});

test('Tailwind scans every application source directory explicitly', () => {
  const globalStylesheet = readProjectFile('app/globals.css');

  assert.match(globalStylesheet, /@source "\.\/\*\*\/\*\.\{js,ts,jsx,tsx,mdx\}";/);
  assert.match(globalStylesheet, /@source "\.\.\/src\/\*\*\/\*\.\{js,ts,jsx,tsx,mdx\}";/);
  assert.match(globalStylesheet, /@source "\.\.\/app\/\*\*\/\*\.\{js,ts,jsx,tsx,mdx\}";/);
});
