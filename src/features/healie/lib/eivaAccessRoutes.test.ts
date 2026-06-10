import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const projectRoot = process.cwd();

function readRoute(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8');
}

test('EIVA session start route enforces chat feature access', () => {
  const source = readRoute('app/api/session/start/route.ts');

  assert.match(source, /requirePatientFeatureAccess/);
  assert.match(source, /feature:\s*["']chat["']/);
});

test('EIVA session detail route enforces chat feature access', () => {
  const source = readRoute('app/api/session/detail/route.ts');

  assert.match(source, /requirePatientFeatureAccess/);
  assert.match(source, /feature:\s*["']chat["']/);
});

test('EIVA flow next route enforces chat feature access', () => {
  const source = readRoute('app/api/flow/next/route.ts');

  assert.match(source, /requirePatientFeatureAccess/);
  assert.match(source, /feature:\s*["']chat["']/);
});

test('EIVA chat session read route enforces chat feature access', () => {
  const source = readRoute('app/api/chat/session/route.ts');
  const getHandler = source.match(
    /export async function GET[\s\S]*?export async function POST/
  )?.[0];

  assert.ok(getHandler);
  assert.match(getHandler, /requirePatientFeatureAccess/);
  assert.match(getHandler, /feature:\s*["']chat["']/);
});
