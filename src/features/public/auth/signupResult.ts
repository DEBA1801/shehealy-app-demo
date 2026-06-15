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
    return 'An account already exists for this email address. Please sign in with the account type you originally created.';
  }

  return params.userType === 'healer'
    ? 'Your healer account has been created successfully! Please check your email to verify your account, then sign in to complete your onboarding.'
    : 'Your account has been created successfully! Please check your email to verify your account, then sign in to complete your onboarding.';
}

