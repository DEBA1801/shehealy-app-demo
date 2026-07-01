import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import {
  buildUserDirectorySelectColumns,
  isUserDirectoryMissingAccountTypeColumnError,
  isUserDirectoryMissingRoleColumnError,
  serializeUserDirectoryBackfillEntry,
} from './userDirectorySchema.ts';
import { isMissingAuthUserError } from './userDirectoryErrors.ts';

export type UserDirectoryEntry = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
  account_type: string | null;
};

type UserDirectoryRow = {
  user_id: string;
  email: string | null;
  full_name: string | null;
  role?: string | null;
  account_type?: string | null;
};

const USER_DIRECTORY_CACHE_TTL_MS = 60_000;

let userDirectoryTableAvailable = true;
let userDirectoryAccountTypeColumnAvailable = true;
let userDirectoryRoleColumnAvailable = true;

const userDirectoryCache = new Map<
  string,
  {
    expiresAt: number;
    value: UserDirectoryEntry;
  }
>();

function getCachedUserDirectoryEntry(userId: string): UserDirectoryEntry | null {
  const cached = userDirectoryCache.get(userId);

  if (!cached) {
    return null;
  }

  if (cached.expiresAt <= Date.now()) {
    userDirectoryCache.delete(userId);
    return null;
  }

  return cached.value;
}

function setCachedUserDirectoryEntry(entry: UserDirectoryEntry): void {
  userDirectoryCache.set(entry.id, {
    expiresAt: Date.now() + USER_DIRECTORY_CACHE_TTL_MS,
    value: entry,
  });
}

function isUserDirectoryUnavailableError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();
  return (
    combinedMessage.includes("could not find the table 'public.user_directory'") ||
    combinedMessage.includes('permission denied for table user_directory') ||
    combinedMessage.includes('permission denied for relation user_directory')
  );
}

async function loadUserDirectoryRows(
  userIds: string[]
): Promise<Map<string, UserDirectoryEntry>> {
  if (
    !userDirectoryTableAvailable ||
    !userDirectoryAccountTypeColumnAvailable ||
    userIds.length === 0
  ) {
    return new Map();
  }

  let { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('user_directory')
        .select(
          buildUserDirectorySelectColumns({
            includeAccountTypeColumn: userDirectoryAccountTypeColumnAvailable,
            includeRoleColumn: userDirectoryRoleColumnAvailable,
          })
        )
        .in('user_id', userIds))(),
    8000
  );

  if (error && isUserDirectoryMissingAccountTypeColumnError(error)) {
    userDirectoryAccountTypeColumnAvailable = false;
    return new Map();
  }

  if (error && isUserDirectoryMissingRoleColumnError(error)) {
    userDirectoryRoleColumnAvailable = false;
    const retryResult = await withTimeout(
      (async () =>
        supabaseServer
          .from('user_directory')
          .select(
            buildUserDirectorySelectColumns({
              includeAccountTypeColumn: userDirectoryAccountTypeColumnAvailable,
              includeRoleColumn: false,
            })
          )
          .in('user_id', userIds))(),
      8000
    );
    data = retryResult.data;
    error = retryResult.error;
  }

  if (error && isUserDirectoryMissingAccountTypeColumnError(error)) {
    userDirectoryAccountTypeColumnAvailable = false;
    return new Map();
  }

  if (error) {
    if (isUserDirectoryUnavailableError(error)) {
      userDirectoryTableAvailable = false;
      return new Map();
    }

    throw new Error(error.message || 'Failed to load the user directory.');
  }

  const result = new Map<string, UserDirectoryEntry>();

  for (const row of (data ?? []) as unknown as UserDirectoryRow[]) {
    const entry = {
      id: row.user_id,
      email: row.email ?? null,
      full_name: row.full_name ?? null,
      role: row.role ?? null,
      account_type: row.account_type ?? null,
    } satisfies UserDirectoryEntry;
    result.set(entry.id, entry);
    setCachedUserDirectoryEntry(entry);
  }

  return result;
}

async function backfillUserDirectory(entries: UserDirectoryEntry[]): Promise<void> {
  if (!userDirectoryTableAvailable || entries.length === 0) {
    return;
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('user_directory').upsert(
        entries.map((entry) =>
          serializeUserDirectoryBackfillEntry(entry, {
            includeAccountTypeColumn: userDirectoryAccountTypeColumnAvailable,
            includeRoleColumn: userDirectoryRoleColumnAvailable,
          })
        ),
        { onConflict: 'user_id' }
      ))(),
    8000
  );

  if (error) {
    if (isUserDirectoryMissingAccountTypeColumnError(error)) {
      userDirectoryAccountTypeColumnAvailable = false;
      return backfillUserDirectory(entries);
    }

    if (isUserDirectoryMissingRoleColumnError(error)) {
      userDirectoryRoleColumnAvailable = false;
      return backfillUserDirectory(entries);
    }

    if (isUserDirectoryUnavailableError(error)) {
      userDirectoryTableAvailable = false;
    }
  }
}

async function loadAuthFallbackEntries(
  userIds: string[]
): Promise<Map<string, UserDirectoryEntry>> {
  if (userIds.length === 0) {
    return new Map();
  }

  const entries = await Promise.all(
    userIds.map(async (userId) => {
      const { data, error } = await withTimeout(
        supabaseServer.auth.admin.getUserById(userId),
        8000
      );

      if (error) {
        if (isMissingAuthUserError(error)) {
          return null;
        }

        throw new Error(error.message || 'Failed to load auth user.');
      }

      if (!data.user) {
        return null;
      }

      const entry = {
        id: userId,
        email: data.user.email ?? null,
        full_name:
          typeof data.user.user_metadata?.full_name === 'string'
            ? data.user.user_metadata.full_name
            : null,
        role:
          typeof data.user.user_metadata?.role === 'string'
            ? data.user.user_metadata.role
            : null,
        account_type:
          typeof data.user.user_metadata?.role === 'string' &&
          ['healie', 'healer', 'admin'].includes(data.user.user_metadata.role)
            ? data.user.user_metadata.role
            : null,
      } satisfies UserDirectoryEntry;

      setCachedUserDirectoryEntry(entry);
      return entry;
    })
  );
  const existingEntries = entries.filter(
    (entry): entry is UserDirectoryEntry => entry !== null
  );

  void backfillUserDirectory(existingEntries);

  return new Map(existingEntries.map((entry) => [entry.id, entry]));
}

export async function getUserDirectoryEntries(
  userIds: string[]
): Promise<Map<string, UserDirectoryEntry>> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const result = new Map<string, UserDirectoryEntry>();
  const missingUserIds: string[] = [];

  for (const userId of uniqueUserIds) {
    const cached = getCachedUserDirectoryEntry(userId);

    if (cached) {
      result.set(userId, cached);
      continue;
    }

    missingUserIds.push(userId);
  }

  if (missingUserIds.length === 0) {
    return result;
  }

  const directoryEntries = await loadUserDirectoryRows(missingUserIds);

  for (const [userId, entry] of directoryEntries.entries()) {
    result.set(userId, entry);
  }

  const fallbackUserIds = missingUserIds.filter((userId) => !directoryEntries.has(userId));

  if (fallbackUserIds.length > 0) {
    const fallbackEntries = await loadAuthFallbackEntries(fallbackUserIds);

    for (const [userId, entry] of fallbackEntries.entries()) {
      result.set(userId, entry);
    }
  }

  return result;
}

export async function getUserDirectoryEntry(
  userId: string
): Promise<UserDirectoryEntry | null> {
  const entries = await getUserDirectoryEntries([userId]);
  return entries.get(userId) ?? null;
}
