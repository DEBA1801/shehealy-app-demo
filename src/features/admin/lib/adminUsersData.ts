import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { generateUniqueHealerSlug } from '@/src/shared/lib/healerSlug';
import { upsertHealieProfile } from '@/src/features/healie/lib/healieAuth';
import {
  type AdminUserListItem,
  type AdminUserAccountStatus,
  type AdminUserRole,
  type AdminUserRoleFilter,
  type AdminUsersListResponse,
} from '@/src/features/admin/lib/adminUsers';
import type { AdminEntityType } from '@/src/features/admin/lib/adminHealers';
import { logAdminAction } from '@/src/features/admin/lib/adminPortal';
import { getAuthAccountType } from '@/src/shared/lib/authAccountType';
import { getUserDirectoryEntries } from '@/src/shared/lib/userDirectory';

type RawHealieProfile = {
  user_id: string;
  phone_number: string | null;
  updated_at: string | null;
};

type RawHealerProfile = {
  user_id: string;
  phone_number: string | null;
  updated_at: string | null;
};

type AuthUserRecord = {
  id: string;
  email?: string | null;
  phone?: string | null;
  created_at?: string | null;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  banned_until?: string | null;
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
};

const EMPTY_SUMMARY = {
  all: 0,
  healie: 0,
  healer: 0,
  admin: 0,
  active: 0,
  suspended: 0,
  restricted: 0,
  unverified: 0,
} as const;

function parsePageParam(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

function getUserRole(user: AuthUserRecord): AdminUserRole | null {
  const accountType = getAuthAccountType({
    email: user.email ?? null,
    app_metadata: user.app_metadata ?? null,
    user_metadata: user.user_metadata ?? null,
  });

  // Legacy administrator accounts may still carry their display role in user
  // metadata. This makes them visible in the protected roster without using
  // that editable field to authorize admin access.
  if (accountType === null && user.user_metadata?.role === 'admin') {
    return 'admin';
  }

  return accountType === 'healie' ||
    accountType === 'healer' ||
    accountType === 'admin'
    ? accountType
    : null;
}

function getAuditEntityType(role: AdminUserRole): AdminEntityType {
  if (role === 'healie') {
    return 'healie';
  }

  if (role === 'healer') {
    return 'healer';
  }

  return 'admin';
}

function getAccountStatus(user: AuthUserRecord): AdminUserAccountStatus {
  const metadataStatus = user.user_metadata?.admin_account_status;

  if (metadataStatus === 'restricted') {
    return 'restricted';
  }

  const bannedUntil = user.banned_until ? Date.parse(user.banned_until) : Number.NaN;

  if (Number.isFinite(bannedUntil) && bannedUntil > Date.now()) {
    return 'suspended';
  }

  return 'active';
}

async function listAuthUsers(): Promise<AuthUserRecord[]> {
  const authAdmin = supabaseServer.auth.admin as unknown as {
    listUsers: (params: { page: number; perPage: number }) => Promise<{
      data?: { users?: AuthUserRecord[] | null } | null;
      error?: { message?: string | null } | null;
    }>;
  };
  const perPage = 1000;
  const users: AuthUserRecord[] = [];

  for (let page = 1; ; page += 1) {
    const { data, error } = await withTimeout(
      authAdmin.listUsers({ page, perPage }),
      8000
    );

    if (error) {
      throw new Error(error.message || 'Failed to load admin users.');
    }

    const pageUsers = data?.users ?? [];
    users.push(...pageUsers);

    if (pageUsers.length < perPage) {
      break;
    }
  }

  return users;
}

async function getHealieProfilesMap(): Promise<Map<string, RawHealieProfile>> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healie_profiles')
        .select('user_id, phone_number, updated_at'))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load healie profiles.');
  }

  return new Map(
    ((data ?? []) as RawHealieProfile[]).map((entry) => [entry.user_id, entry])
  );
}

async function getHealerProfilesMap(): Promise<Map<string, RawHealerProfile>> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .select('user_id, phone_number, updated_at'))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load healer profiles.');
  }

  return new Map(
    ((data ?? []) as RawHealerProfile[]).map((entry) => [entry.user_id, entry])
  );
}

export async function listAdminUsers(params: {
  role: AdminUserRoleFilter;
  search: string;
  page: number;
  limit: number;
}): Promise<AdminUsersListResponse> {
  const page = parsePageParam(params.page, 1);
  const limit = Math.min(parsePageParam(params.limit, 20), 50);
  const normalizedSearch = params.search.trim().toLowerCase();

  const [authUsers, healieProfiles, healerProfiles] = await Promise.all([
    listAuthUsers(),
    getHealieProfilesMap(),
    getHealerProfilesMap(),
  ]);

  const relevantUsers = authUsers.filter((user) => Boolean(getUserRole(user)));

  const directoryEntries = await getUserDirectoryEntries(relevantUsers.map((user) => user.id));

  const allMatchingItems = relevantUsers
    .map((user) => {
      const role = getUserRole(user);
      if (!role) {
        return null;
      }

      const directoryEntry = directoryEntries.get(user.id);
      const profilePhone =
        role === 'healie'
          ? healieProfiles.get(user.id)?.phone_number ?? null
          : role === 'healer'
            ? healerProfiles.get(user.id)?.phone_number ?? null
            : null;
      const fullName =
        directoryEntry?.full_name?.trim() ||
        (typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name.trim()
          : '') ||
        'Unnamed user';

      const item = {
        user_id: user.id,
        full_name: fullName,
        email: user.email ?? directoryEntry?.email ?? null,
        phone_number: profilePhone ?? user.phone ?? null,
        role,
        account_status: getAccountStatus(user),
        email_verified: Boolean(user.email_confirmed_at),
        created_at: user.created_at ?? null,
        last_sign_in_at: user.last_sign_in_at ?? null,
      } satisfies AdminUserListItem;

      if (!normalizedSearch) {
        return item;
      }

      const haystack = [
        item.full_name,
        item.email ?? '',
        item.phone_number ?? '',
        item.role,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedSearch) ? item : null;
    })
    .filter((item): item is AdminUserListItem => Boolean(item));

  const summary = { ...EMPTY_SUMMARY };

  for (const item of allMatchingItems) {
    summary.all += 1;
    summary[item.role] += 1;
    summary[item.account_status] += 1;

    if (!item.email_verified) {
      summary.unverified += 1;
    }
  }

  const items =
    params.role === 'all'
      ? allMatchingItems
      : allMatchingItems.filter((item) => item.role === params.role);

  const offset = (page - 1) * limit;
  const paginatedItems = items.slice(offset, offset + limit);

  return {
    items: paginatedItems,
    summary,
    page,
    limit,
    total: items.length,
    has_more: offset + limit < items.length,
    role: params.role,
    search: params.search,
  };
}

async function updateAuthUserMetadata(params: {
  userId: string;
  fullName: string;
  role: AdminUserRole;
  email?: string | null;
  phoneNumber?: string | null;
  adminAccountStatus?: string | null;
  restrictionReason?: string | null;
  banDuration?: string | null;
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

  const payload: Record<string, unknown> = {
    email: params.email?.trim() || undefined,
    phone: params.phoneNumber?.trim() || undefined,
    user_metadata: {
      ...existingMetadata,
      full_name: params.fullName.trim(),
      role: params.role,
      admin_account_status: params.adminAccountStatus ?? 'active',
      restriction_reason: params.restrictionReason ?? null,
    },
  };

  if (params.banDuration !== undefined) {
    payload.ban_duration = params.banDuration;
  }

  const { error } = await withTimeout(
    supabaseServer.auth.admin.updateUserById(params.userId, payload),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update the auth user.');
  }
}

async function updateUserProfileRecord(params: {
  userId: string;
  role: AdminUserRole;
  fullName: string;
  phoneNumber: string;
}): Promise<void> {
  if (params.role === 'admin') {
    return;
  }

  if (params.role === 'healie') {
    await upsertHealieProfile({
      userId: params.userId,
      consentToAi: false,
      consentToDataProcessing: false,
    });

    const { error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('healie_profiles')
          .update({
            phone_number: params.phoneNumber.trim() || null,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', params.userId))(),
      8000
    );

    if (error) {
      throw new Error(error.message || 'Failed to update the healie profile.');
    }

    return;
  }

  const { error: profileError } = await withTimeout(
    (async () =>
      supabaseServer.from('profiles').upsert(
        {
          id: params.userId,
          full_name: params.fullName.trim(),
          status: 'active',
          onboarding_completed: false,
        },
        { onConflict: 'id' }
      ))(),
    8000
  );

  if (profileError) {
    throw new Error(profileError.message || 'Failed to update the healer profile.');
  }

  const slug = await generateUniqueHealerSlug(params.fullName, params.userId);

  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('healer_profiles').upsert(
        {
          user_id: params.userId,
          slug,
          phone_number: params.phoneNumber.trim() || null,
          license_number: 'Pending admin setup',
          years_experience: 0,
          bio: '',
          languages: [],
          education: [],
          consultation_modes: ['video'],
          verification_status: 'pending',
          verified_at: null,
          is_accepting_healies: false,
          fee_amount: 0,
          fee_currency: 'INR',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      ))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update the healer profile.');
  }
}

export async function createAdminUser(params: {
  adminUserId: string;
  role: Exclude<AdminUserRole, 'admin'>;
  fullName: string;
  email: string;
  password: string;
  phoneNumber: string;
}): Promise<void> {
  const { data, error } = await withTimeout(
    supabaseServer.auth.admin.createUser({
      email: params.email.trim(),
      password: params.password,
      phone: params.phoneNumber.trim() || undefined,
      email_confirm: false,
      user_metadata: {
        full_name: params.fullName.trim(),
        role: params.role,
        admin_account_status: 'active',
      },
    }),
    8000
  );

  if (error || !data.user) {
    throw new Error(error?.message || 'Failed to create the auth user.');
  }

  await updateUserProfileRecord({
    userId: data.user.id,
    role: params.role,
    fullName: params.fullName,
    phoneNumber: params.phoneNumber,
  });

  await logAdminAction({
    adminUserId: params.adminUserId,
      actionType: 'user_created',
      entityType: getAuditEntityType(params.role),
    entityId: data.user.id,
    targetUserId: data.user.id,
    metadata: {
      email: params.email.trim(),
      role: params.role,
    },
  });
}

export async function mutateAdminUser(params: {
  adminUserId: string;
  action:
    | 'update_profile'
    | 'send_password_reset'
    | 'send_email_verification'
    | 'suspend_account'
    | 'restore_account'
    | 'restrict_account'
    | 'delete_account';
  userId: string;
  role: AdminUserRole;
  fullName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  reason?: string | null;
  origin: string;
}): Promise<void> {
  const entityType = getAuditEntityType(params.role);

  if (params.action === 'update_profile') {
    if (!params.fullName?.trim()) {
      throw new Error('full_name is required.');
    }

    await updateAuthUserMetadata({
      userId: params.userId,
      fullName: params.fullName,
      role: params.role,
      email: params.email,
      phoneNumber: params.phoneNumber,
    });
    await updateUserProfileRecord({
      userId: params.userId,
      role: params.role,
      fullName: params.fullName,
      phoneNumber: params.phoneNumber ?? '',
    });
    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'user_profile_updated',
      entityType,
      entityId: params.userId,
      targetUserId: params.userId,
      metadata: {
        email: params.email ?? null,
        phone_number: params.phoneNumber ?? null,
      },
    });
    return;
  }

  if (params.action === 'send_password_reset') {
    if (!params.email?.trim()) {
      throw new Error('A valid email is required for password reset.');
    }

    const authClient = supabaseServer.auth as unknown as {
      resetPasswordForEmail: (email: string, options: { redirectTo: string }) => Promise<{
        data?: unknown;
        error?: { message?: string | null } | null;
      }>;
    };

    const { error } = await withTimeout(
      authClient.resetPasswordForEmail(params.email.trim(), {
        redirectTo: `${params.origin}/auth/reset-password`,
      }),
      8000
    );

    if (error) {
      throw new Error(error.message || 'Failed to send the password reset link.');
    }

    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'user_password_reset_sent',
      entityType,
      entityId: params.userId,
      targetUserId: params.userId,
    });
    return;
  }

  if (params.action === 'send_email_verification') {
    if (!params.email?.trim()) {
      throw new Error('A valid email is required for verification.');
    }

    const authClient = supabaseServer.auth as unknown as {
      resend: (params: {
        type: 'signup';
        email: string;
        options?: { emailRedirectTo?: string };
      }) => Promise<{ data?: unknown; error?: { message?: string | null } | null }>;
    };

    const { error } = await withTimeout(
      authClient.resend({
        type: 'signup',
        email: params.email.trim(),
        options: {
          emailRedirectTo: `${params.origin}/auth`,
        },
      }),
      8000
    );

    if (error) {
      throw new Error(error.message || 'Failed to send the email verification link.');
    }

    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'user_email_verification_sent',
      entityType,
      entityId: params.userId,
      targetUserId: params.userId,
    });
    return;
  }

  if (params.action === 'suspend_account') {
    await updateAuthUserMetadata({
      userId: params.userId,
      fullName: params.fullName?.trim() || 'User',
      role: params.role,
      email: params.email,
      phoneNumber: params.phoneNumber,
      adminAccountStatus: 'suspended',
      restrictionReason: params.reason ?? null,
      banDuration: '876000h',
    });
    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'user_account_suspended',
      entityType,
      entityId: params.userId,
      targetUserId: params.userId,
      reason: params.reason ?? null,
    });
    return;
  }

  if (params.action === 'restore_account') {
    await updateAuthUserMetadata({
      userId: params.userId,
      fullName: params.fullName?.trim() || 'User',
      role: params.role,
      email: params.email,
      phoneNumber: params.phoneNumber,
      adminAccountStatus: 'active',
      restrictionReason: null,
      banDuration: 'none',
    });
    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'user_account_restored',
      entityType,
      entityId: params.userId,
      targetUserId: params.userId,
    });
    return;
  }

  if (params.action === 'restrict_account') {
    await updateAuthUserMetadata({
      userId: params.userId,
      fullName: params.fullName?.trim() || 'User',
      role: params.role,
      email: params.email,
      phoneNumber: params.phoneNumber,
      adminAccountStatus: 'restricted',
      restrictionReason: params.reason ?? null,
    });
    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'user_account_restricted',
      entityType,
      entityId: params.userId,
      targetUserId: params.userId,
      reason: params.reason ?? null,
    });
    return;
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'user_account_deleted',
    entityType,
    entityId: params.userId,
    targetUserId: params.userId,
    reason: params.reason ?? null,
    metadata: {
      email: params.email ?? null,
      role: params.role,
    },
  });

  const { error: deleteError } = await withTimeout(
    supabaseServer.auth.admin.deleteUser(params.userId),
    8000
  );

  if (deleteError) {
    throw new Error(deleteError.message || 'Failed to delete the auth user.');
  }

  await withTimeout(
    Promise.all([
      supabaseServer.from('healie_profiles').delete().eq('user_id', params.userId),
      supabaseServer.from('healer_profiles').delete().eq('user_id', params.userId),
      supabaseServer.from('profiles').delete().eq('id', params.userId),
      supabaseServer.from('user_directory').delete().eq('user_id', params.userId),
    ]),
    8000
  );
}
