export type UserDirectoryEntryLike = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
  account_type: string | null;
};

export type UserDirectoryColumnOptions = {
  includeAccountTypeColumn: boolean;
  includeRoleColumn: boolean;
};

export function buildUserDirectorySelectColumns({
  includeAccountTypeColumn,
  includeRoleColumn,
}: UserDirectoryColumnOptions): string {
  return [
    'user_id',
    'email',
    'full_name',
    ...(includeRoleColumn ? ['role'] : []),
    ...(includeAccountTypeColumn ? ['account_type'] : []),
  ].join(', ');
}

export function serializeUserDirectoryBackfillEntry(
  entry: UserDirectoryEntryLike,
  { includeAccountTypeColumn, includeRoleColumn }: UserDirectoryColumnOptions
): {
  user_id: string;
  email: string | null;
  full_name: string | null;
  role?: string | null;
  account_type?: string | null;
} {
  return {
    user_id: entry.id,
    email: entry.email,
    full_name: entry.full_name,
    ...(includeRoleColumn ? { role: entry.role } : {}),
    ...(includeAccountTypeColumn ? { account_type: entry.account_type } : {}),
  };
}

export function isUserDirectoryMissingAccountTypeColumnError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();
  return (
    combinedMessage.includes('column user_directory.account_type does not exist') ||
    combinedMessage.includes("column 'account_type' does not exist") ||
    (combinedMessage.includes('schema cache') && combinedMessage.includes("'account_type'"))
  );
}

export function isUserDirectoryMissingRoleColumnError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();
  return (
    combinedMessage.includes('column user_directory.role does not exist') ||
    combinedMessage.includes("column 'role' does not exist") ||
    (combinedMessage.includes('schema cache') && combinedMessage.includes("'role'"))
  );
}
