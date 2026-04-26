import type { AuthUserType } from '@/src/shared/lib/authRouting';

type SignupResult = {
  user?: {
    identities?: unknown[] | null;
  } | null;
};

export function isDuplicateSignupResult(result: SignupResult): boolean {
  return Array.isArray(result.user?.identities) && result.user.identities.length === 0;
}

export function getSignupNoSessionMessage(params: {
  userType: AuthUserType;
  duplicateSignup: boolean;
}): string {
  if (params.duplicateSignup) {
    return 'An account already exists for this email. Please sign in with the account type you originally created.';
  }

  return params.userType === 'doctor'
    ? 'Your doctor account was created. Please confirm your email, then sign in to continue to doctor onboarding.'
    : 'Your account was created. Please confirm your email, then sign in to continue to patient onboarding.';
}
