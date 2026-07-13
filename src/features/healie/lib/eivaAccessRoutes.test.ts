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

  assert.match(source, /requireHealieFeatureAccess/);
  assert.match(source, /feature:\s*["']chat["']/);
});

test('EIVA session detail route enforces chat feature access', () => {
  const source = readRoute('app/api/session/detail/route.ts');

  assert.match(source, /requireHealieFeatureAccess/);
  assert.match(source, /feature:\s*["']chat["']/);
});

test('EIVA flow next route enforces chat feature access', () => {
  const source = readRoute('app/api/flow/next/route.ts');

  assert.match(source, /requireHealieFeatureAccess/);
  assert.match(source, /feature:\s*["']chat["']/);
});

test('EIVA chat session read route enforces chat feature access', () => {
  const source = readRoute('app/api/chat/session/route.ts');
  const getHandler = source.match(
    /export async function GET[\s\S]*?export async function POST/
  )?.[0];

  assert.ok(getHandler);
  assert.match(getHandler, /requireHealieFeatureAccess/);
  assert.match(getHandler, /feature:\s*["']chat["']/);
});

test('EIVA session route chooses navigation based on the authenticated session', () => {
  const source = readRoute('app/eiva-session/page.tsx');

  assert.match(source, /PublicSiteHeader/);
  assert.match(source, /publicMarketingNavLinks/);
  assert.match(source, /forcePublicNav/);
  assert.match(source, /HealiePortalHeader/);
  assert.match(source, /accessToken\s*\?\s*\(/);
});

test('guest EIVA chat route can render the public site header instead of portal navigation', () => {
  const source = readRoute('app/chat/page.tsx');

  assert.match(source, /PublicSiteHeader/);
  assert.match(source, /publicMarketingNavLinks/);
  assert.match(source, /forcePublicNav/);
  assert.match(source, /isGuestChatSession/);
});
