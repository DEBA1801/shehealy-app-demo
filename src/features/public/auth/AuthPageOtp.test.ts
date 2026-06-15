import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('public auth page exposes identifier-first OTP flow with password fallback', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /Email or phone number/);
  assert.match(source, /Use magic link/);
  assert.match(source, /Send magic link/);
  assert.match(source, /Send code/);
  assert.match(source, /We&apos;ll text a one-time code to this number\./);
  assert.match(source, /We&apos;ll send a secure sign-in link to your email\./);
  assert.match(source, /getOtpIdentifierType/);
  assert.match(source, /enter the verification code/i);
  assert.match(source, /Use password/);
  assert.match(source, /\/api\/auth\/otp\/request/);
  assert.match(source, /\/api\/auth\/otp\/verify/);
  assert.match(source, /\/api\/auth\/role/);
  assert.match(source, /mode === "signup" && availableChannels\.length > 1/);
});

test('public auth page syncs selected role before password redirect resolution', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /async function syncSelectedAuthRole/);
  assert.match(source, /await syncSelectedAuthRole\(/);
  assert.match(source, /supabase\.auth\.refreshSession\(\)/);
  assert.match(source, /trustTypeHint: true/);
});

test('public auth page defaults to sign-in and shows updated auth copy', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /const \[mode, setMode\] = useState<AuthMode>\("signin"\)/);
  assert.match(source, />\s*Sign-up\s*</);
  assert.match(source, />\s*Sign-in\s*</);
  assert.match(source, /if you're a healie and here to seek professional support\./i);
  assert.match(source, /if you're a care-giver and here to help\./i);
  assert.match(source, /Use your email and password to continue\./);
});

test('public auth page places prefer password switch above the sign-in CTA', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(
    source,
    /mode === "signin" \? renderAltAccessCard\(\) : null}\s*<div className={styles\.actions}>/,
  );
});

test('public auth page introduces a role-first step and back navigation', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /type AuthStep = "role" \| "form"/);
  assert.match(source, /const hasExplicitTypeHint =\s*typeHint === "healie" \|\| typeHint === "healer" \|\| typeHint === "healer";/);
  assert.match(source, /const \[authStep, setAuthStep\] = useState<AuthStep>\("role"\);/);
  assert.match(source, /Choose whether you're continuing as a healie or a healer\./);
  assert.match(source, /Continue as Healie/);
  assert.match(source, />\s*Back\s*</);
});

test('public marketing entry points use healie language', () => {
  const authSource = readSource('src/features/public/auth/AuthPage.tsx');
  const headerSource = readSource('src/features/public/homepage/PublicSiteHeader.tsx');
  const aboutSource = readSource('src/features/public/about/AboutPage.tsx');

  assert.match(headerSource, /Healie Access/);
  assert.match(aboutSource, /Healie Access/);
  assert.match(authSource, /Continue as Healie/);
  assert.match(authSource, /Eiva/);
});

test('public auth page reuses the shared public site header', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /PublicSiteHeader/);
  assert.match(source, /publicHomepageNavLinks/);
  assert.doesNotMatch(source, /const publicNavLinks = \[/);
  assert.doesNotMatch(source, /const \[mobileMenuOpen, setMobileMenuOpen\]/);
});

test('public auth page updates visible healie copy to healie language', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /Healie or Healer/);
  assert.match(source, /Please accept the healie consent checkbox to create your account\./);
});

test('public auth page keeps sign-in and sign-up inside the role-specific form step', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /function RoleSelectStep/);
  assert.match(source, /function RoleAuthStep/);
  assert.match(source, /authStep === "role" \? \(/);
  assert.match(source, /mode !== "forgot" \? \(/);
});

test('public auth page includes animated auth stage hooks', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');
  const styles = readSource('src/features/public/auth/AuthPage.module.css');

  assert.match(source, /authStepDirection/);
  assert.match(source, /styles\.stageForward/);
  assert.match(source, /styles\.stageBackward/);
  assert.match(styles, /\.stageForward/);
  assert.match(styles, /\.stageBackward/);
});

test('public auth page role cards render the healie and healer images', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');
  const styles = readSource('src/features/public/auth/AuthPage.module.css');

  assert.match(source, /from "next\/image"/);
  assert.match(source, /src="\/images\/auth\/healie-login\.png"/);
  assert.match(source, /src="\/images\/auth\/healer-login\.png"/);
  assert.match(styles, /\.roleImageWrap/);
  assert.match(styles, /\.roleImage/);
  assert.match(styles, /width:\s*100%/);
  assert.match(styles, /\.roleImageBadge/);
  assert.match(styles, /\.roleCard:hover \.roleImageBadge/);
});
