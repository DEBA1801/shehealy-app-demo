import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('healie OTP destination keeps basic onboarding separate from consultation profile completion', () => {
  const source = readSource('src/shared/lib/authOtpFlow.ts');

  assert.match(
    source,
    /if \(!onboardingStatus\.complete\) \{[\s\S]*return buildOnboardingHref\("healie", params\.nextPath\);[\s\S]*\}/,
  );
  assert.match(
    source,
    /return resolveSignedInDestination\([\s\S]*"healie",[\s\S]*params\.nextPath,[\s\S]*onboardingStatus\.complete,[\s\S]*\);/,
  );
  assert.doesNotMatch(source, /consultationStatus\.complete/);
});

test('healer OTP destination still routes complete healer profiles past onboarding', () => {
  const source = readSource('src/shared/lib/authOtpFlow.ts');

  assert.match(
    source,
    /if \(params\.role === "healer"\) \{[\s\S]*const profile = await getHealerProfileByUserId\(params\.user\.id\);[\s\S]*return resolveSignedInDestination\([\s\S]*"healer",[\s\S]*params\.nextPath,[\s\S]*Boolean\(profile\),[\s\S]*\);/,
  );
});

test('ensureOtpSignupIsAllowed utilizes lookupAnyOtpAccountByIdentifier for cross-role protection', () => {
  const source = readSource('src/shared/lib/authOtpFlow.ts');

  assert.match(
    source,
    /await lookupAnyOtpAccountByIdentifier\([\s\S]*identifier: normalizedEmail,[\s\S]*\)/
  );
});

