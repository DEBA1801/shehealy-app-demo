export type AuthAccountType = 'healie' | 'patient' | 'healer' | 'doctor' | 'admin';

type AuthAccountUser = {
  email?: string | null;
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

  if (role === 'patient' || role === 'healie') {
    return 'healie';
  }

  if (role === 'doctor' || role === 'healer') {
    return 'healer';
  }

  return role === 'admin' ? role : null;
}

export function getAuthAccountType(user: AuthAccountUser): AuthAccountType | null {
  if (isConfiguredAdminEmail(user.email)) {
    return 'admin';
  }

  const role = getAuthMetadataRole(user);

  if (role) {
    return role;
  }

  return null;
}

export function canUseHealieAccount(accountType: AuthAccountType | null): boolean {
  return accountType === null || accountType === 'healie' || accountType === 'patient';
}

export function canUseHealerAccount(accountType: AuthAccountType | null): boolean {
  return accountType === 'healer' || accountType === 'doctor';
}

export function canUseDoctorAccount(accountType: AuthAccountType | null): boolean {
  return canUseHealerAccount(accountType);
}

export function canUsePatientAccount(accountType: AuthAccountType | null): boolean {
  return canUseHealieAccount(accountType);
}
