export type AuthAccountType = 'healie' | 'healer' | 'admin';

type AuthAccountUser = {
  email?: string | null;
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
};

export function getConfiguredAdminEmails(): Set<string> {
  return new Set(
    (process.env.SHEHEALY_ADMIN_EMAILS ?? '')
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isConfiguredAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email && getConfiguredAdminEmails().has(email.toLowerCase()));
}

export function getAuthMetadataRole(
  user: Pick<AuthAccountUser, 'user_metadata'>
): AuthAccountType | null {
  const role =
    typeof user.user_metadata?.role === 'string' ? user.user_metadata.role : null;

  if (role === 'healie') {
    return 'healie';
  }

  if (role === 'healer') {
    return 'healer';
  }

  return null;
}

export function getAuthAccountType(user: AuthAccountUser): AuthAccountType | null {
  if (isConfiguredAdminEmail(user.email)) {
    return 'admin';
  }

  if (user.app_metadata?.role === 'admin') {
    return 'admin';
  }

  const role = getAuthMetadataRole(user);

  if (role) {
    return role;
  }

  return null;
}

export function canUseHealieAccount(accountType: AuthAccountType | null): boolean {
  return accountType === null || accountType === 'healie';
}

export function canUseHealerAccount(accountType: AuthAccountType | null): boolean {
  return accountType === 'healer';
}
