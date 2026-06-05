import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const componentPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminUsersPage.tsx'
);

const stylesheetPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminPortalPage.module.css'
);

function readComponent(): string {
  return readFileSync(componentPath, 'utf8');
}

function readStylesheet(): string {
  return readFileSync(stylesheetPath, 'utf8');
}

test('user role filters render as a standalone row above the table', () => {
  const component = readComponent();

  assert.match(
    component,
    /<div className=\{styles\.userFilterRow\}>[\s\S]*?aria-label="Filter users"[\s\S]*?<\/div>\s*\{refreshing \?/
  );
  assert.doesNotMatch(
    component,
    /\{filtersOpen \? \([\s\S]*?<div className=\{styles\.userFilterRow\}>/
  );
});

test('user role filter row aligns to the left edge', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.userFilterRow\s*\{[\s\S]*?justify-content:\s*flex-start;[\s\S]*?\}/
  );
});
