import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('public auth page exposes email-only OTP flow without public password or SMS branches', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /Email address/);
  assert.match(source, /Send code/);
  assert.match(source, /We&apos;ll send a 6-digit verification code to your email\./);
  assert.match(source, /Enter your verification code/);
  assert.match(source, /\/api\/auth\/otp\/request/);
  assert.match(source, /\/api\/auth\/otp\/verify/);
  assert.doesNotMatch(source, /Email or phone number/);
  assert.doesNotMatch(source, /Use magic link/);
  assert.doesNotMatch(source, /Send magic link/);
  assert.doesNotMatch(source, /Use password/);
  assert.doesNotMatch(source, /signInWithPassword/);
  assert.doesNotMatch(source, /supabase\.auth\.signUp/);
  assert.doesNotMatch(source, /resetPasswordForEmail/);
  assert.doesNotMatch(source, /availableChannels/);
  assert.doesNotMatch(source, /selectedChannel/);
  assert.doesNotMatch(source, /signInUsesPhoneOtp/);
});

test('public auth page defaults to sign-in and shows updated auth copy', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /const \[mode, setMode\] = useState<AuthMode>\("signin"\)/);
  assert.match(source, />\s*Sign-up\s*</);
  assert.match(source, />\s*Sign-in\s*</);
  assert.match(source, /if you're a healie and here to seek professional support\./i);
  assert.match(source, /if you're a care-giver and here to help\./i);
  assert.match(source, /Use your email to receive a secure one-time code\./);
});

test('public auth page renders a six-box OTP entry and success toast', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');
  const styles = readSource('src/features/public/auth/AuthPage.module.css');

  assert.match(source, /OTP_CODE_LENGTH = 6/);
  assert.match(source, /otpInputRefs/);
  assert.match(source, /handleOtpBoxChange/);
  assert.match(source, /handleOtpBoxPaste/);
  assert.match(source, /handleOtpBoxKeyDown/);
  assert.match(source, /authSuccessToast/);
  assert.match(source, /SUCCESS_TOAST_AUTO_DISMISS_MS/);
  assert.match(source, /Code verified/);
  assert.match(styles, /\.otpBoxRow/);
  assert.match(styles, /\.otpBox/);
  assert.match(styles, /\.authSuccessToast/);
  assert.match(styles, /\.authSuccessToastIcon/);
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

test('public navigation exposes contact and legal documents under the Contact menu', () => {
  const headerSource = readSource('src/features/public/homepage/PublicSiteHeader.tsx');

  assert.match(headerSource, /label: 'Contact', children: contactChildren/);
  assert.match(headerSource, /label: 'Contact Us', href: '\/contact'/);
  assert.match(headerSource, /label: 'Privacy Policy', href: '\/privacy-policy'/);
  assert.match(headerSource, /label: 'Terms & Conditions', href: '\/terms-and-conditions'/);
  assert.match(headerSource, /label: 'Terms of Use', href: '\/term-of-use'/);
  assert.match(headerSource, /label: 'Refund Policy', href: '\/refund-policy'/);
  assert.doesNotMatch(headerSource, /label: 'T&C'/);
});

test('public navigation renders portal sign-in as a mobile dropdown', () => {
  const headerSource = readSource('src/features/public/homepage/PublicSiteHeader.tsx');

  assert.match(headerSource, /const portalSignInChildren = \[/);
  assert.match(headerSource, /label="Portal Sign In"/);
  assert.match(headerSource, /items=\{portalSignInChildren\}/);
});

test('signed-in public navigation uses the concise Dashboard label', () => {
  const headerSource = readSource('src/features/public/homepage/PublicSiteHeader.tsx');

  assert.match(headerSource, />Dashboard</);
  assert.doesNotMatch(headerSource, /Go to Dashboard/);
});

test('public auth page reuses the shared public site header', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /PublicSiteHeader/);
  assert.match(source, /publicHomepageNavLinks/);
  assert.doesNotMatch(source, /const publicNavLinks = \[/);
  assert.doesNotMatch(source, /const \[mobileMenuOpen, setMobileMenuOpen\]/);
});

test('public site header owns the homepage-width visual frame globally', () => {
  const headerSource = readSource('src/features/public/homepage/PublicSiteHeader.tsx');

  assert.match(headerSource, /w-\[calc\(100vw-2rem\)\]/);
  assert.match(headerSource, /sm:w-\[calc\(100vw-12rem\)\]/);
  assert.match(headerSource, /lg:w-\[calc\(100vw-18rem\)\]/);
  assert.match(headerSource, /xl:w-\[calc\(100vw-24rem\)\]/);
  assert.doesNotMatch(headerSource, /max-w-\[1180px\]/);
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
  assert.doesNotMatch(source, /mode !== "forgot" \? \(/);
  assert.doesNotMatch(source, /type AuthMode = "signin" \| "signup" \| "forgot"/);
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
