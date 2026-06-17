import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { getUserDirectoryEntries } from '@/src/shared/lib/userDirectory';
import {
  getAvailableOtpChannels,
  normalizeOtpEmail,
  normalizeOtpPhoneNumber,
  type AuthOtpChannel,
  type AuthOtpRole,
} from '@/src/shared/lib/authOtp';

export type AuthOtpAccountLookup = {
  userId: string;
  role: AuthOtpRole;
  email: string | null;
  phoneNumber: string | null;
  fullName: string | null;
  availableChannels: AuthOtpChannel[];
};

type PhoneLookupRow = {
  user_id: string;
  phone_number: string | null;
};

let healerProfilesSupportPhoneNumber = true;

function normalizeOtpRole(role: AuthOtpRole): 'healie' | 'healer' {
  return role === 'healer' ? 'healer' : 'healie';
}

function isMissingHealerPhoneColumnError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return (
    combinedMessage.includes('healer_profiles.phone_number') ||
    combinedMessage.includes('column phone_number does not exist')
  );
}

async function lookupHealieUserIdsByPhone(phoneNumber: string): Promise<string[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healie_profiles')
        .select('user_id, phone_number')
        .eq('phone_number', phoneNumber))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load Healie phone identities.');
  }

  return ((data ?? []) as PhoneLookupRow[]).map((row) => row.user_id);
}

async function lookupHealerUserIdsByPhone(phoneNumber: string): Promise<string[]> {
  if (!healerProfilesSupportPhoneNumber) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .select('user_id, phone_number')
        .eq('phone_number', phoneNumber))(),
    8000
  );

  if (error) {
    if (isMissingHealerPhoneColumnError(error)) {
      healerProfilesSupportPhoneNumber = false;
      return [];
    }

    throw new Error(error.message || 'Failed to load healer phone identities.');
  }

  return ((data ?? []) as PhoneLookupRow[]).map((row) => row.user_id);
}

async function getUserEmailByRoleAndValue(params: {
  role: AuthOtpRole;
  email: string;
}): Promise<AuthOtpAccountLookup[]> {
  const normalizedRole = normalizeOtpRole(params.role);
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('user_directory')
        .select('user_id, email, full_name, account_type')
        .eq('email', params.email)
        .eq('account_type', normalizedRole))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load email identities.');
  }

  const directoryRows = (data ?? []) as Array<{
    user_id: string;
    email: string | null;
    full_name: string | null;
    account_type: string | null;
  }>;
  const userIds = directoryRows.map((row) => row.user_id);
  const phoneNumbersByUserId = await getPhoneNumbersByRole(normalizedRole, userIds);

  return directoryRows.map((row) => ({
    userId: row.user_id,
    role: normalizedRole,
    email: normalizeOtpEmail(row.email) ?? null,
    phoneNumber: phoneNumbersByUserId.get(row.user_id) ?? null,
    fullName: row.full_name?.trim() || null,
    availableChannels: getAvailableOtpChannels({
      email: row.email,
      phoneNumber: phoneNumbersByUserId.get(row.user_id) ?? null,
    }),
  }));
}

async function getPhoneNumbersByRole(
  role: AuthOtpRole,
  userIds: string[]
): Promise<Map<string, string | null>> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const tableName =
    normalizeOtpRole(role) === 'healer' ? 'healer_profiles' : 'healie_profiles';
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from(tableName)
        .select('user_id, phone_number')
        .in('user_id', uniqueUserIds))(),
    8000
  );

  if (error) {
    if (role === 'healer' && isMissingHealerPhoneColumnError(error)) {
      healerProfilesSupportPhoneNumber = false;
      return new Map(uniqueUserIds.map((userId) => [userId, null]));
    }

    throw new Error(error.message || 'Failed to load profile phone numbers.');
  }

  return new Map(
    ((data ?? []) as PhoneLookupRow[]).map((row) => [
      row.user_id,
      normalizeOtpPhoneNumber(row.phone_number) ?? null,
    ])
  );
}

export async function lookupOtpAccountsByIdentifier(params: {
  role: AuthOtpRole;
  identifier: string;
}): Promise<AuthOtpAccountLookup[]> {
  const normalizedEmail = normalizeOtpEmail(params.identifier);

  if (normalizedEmail) {
    return getUserEmailByRoleAndValue({
      role: params.role,
      email: normalizedEmail,
    });
  }

  const normalizedPhone = normalizeOtpPhoneNumber(params.identifier);

  if (!normalizedPhone) {
    return [];
  }

  const userIds =
    normalizeOtpRole(params.role) === 'healer'
      ? await lookupHealerUserIdsByPhone(normalizedPhone)
      : await lookupHealieUserIdsByPhone(normalizedPhone);
  const directoryEntries = await getUserDirectoryEntries(userIds);
  const accounts: AuthOtpAccountLookup[] = [];

  for (const userId of userIds) {
    const entry = directoryEntries.get(userId);

    if (!entry) {
      continue;
    }

    accounts.push({
      userId,
      role: normalizeOtpRole(params.role),
      email: normalizeOtpEmail(entry.email) ?? null,
      phoneNumber: normalizedPhone,
      fullName: entry.full_name?.trim() || null,
      availableChannels: getAvailableOtpChannels({
        email: entry.email,
        phoneNumber: normalizedPhone,
      }),
    });
  }

  return accounts;
}

export async function syncAuthUserPhoneNumber(params: {
  userId: string;
  phoneNumber: string | null;
}): Promise<void> {
  const normalizedPhone = normalizeOtpPhoneNumber(params.phoneNumber);

  const { data: currentUser, error: currentUserError } = await withTimeout(
    supabaseServer.auth.admin.getUserById(params.userId),
    8000
  );

  if (currentUserError) {
    throw new Error(currentUserError.message || 'Failed to load the auth user.');
  }

  const currentPhone = normalizeOtpPhoneNumber(currentUser.user?.phone ?? null);

  if (currentPhone === normalizedPhone) {
    return;
  }

  if (normalizedPhone) {
    const { data: existingUser, error: checkError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('user_directory')
          .select('user_id')
          .eq('phone_number', normalizedPhone)
          .neq('user_id', params.userId)
          .maybeSingle())(),
      8000
    );

    if (checkError) {
      throw new Error(checkError.message || 'Failed to check existing phone registrations.');
    }

    if (existingUser) {
      throw new Error('This phone number is already registered with another account.');
    }
  }

  const { error: updateError } = await withTimeout(
    supabaseServer.auth.admin.updateUserById(params.userId, {
      phone: normalizedPhone ?? undefined,
    }),
    8000
  );

  if (updateError) {
    throw new Error(updateError.message || 'Failed to update the auth phone number.');
  }
}

export async function syncAuthUserRole(params: {
  userId: string;
  role: AuthOtpRole;
  fullName?: string | null;
}): Promise<void> {
  const { data: currentUser, error: currentUserError } = await withTimeout(
    supabaseServer.auth.admin.getUserById(params.userId),
    8000
  );

  if (currentUserError) {
    throw new Error(currentUserError.message || 'Failed to load the auth user.');
  }

  const existingMetadata =
    currentUser.user?.user_metadata && typeof currentUser.user.user_metadata === 'object'
      ? currentUser.user.user_metadata
      : {};
  const normalizedFullName = params.fullName?.trim();

  const { error: updateError } = await withTimeout(
    supabaseServer.auth.admin.updateUserById(params.userId, {
      user_metadata: {
        ...existingMetadata,
        ...(normalizedFullName ? { full_name: normalizedFullName } : {}),
        role: normalizeOtpRole(params.role),
      },
    }),
    8000
  );

  if (updateError) {
    throw new Error(updateError.message || 'Failed to update the auth role.');
  }
}
