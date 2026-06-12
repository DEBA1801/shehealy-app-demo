export type AdminUserRole = 'healie' | 'healer' | 'admin';
export type AdminUserRoleFilter = 'all' | AdminUserRole;
export type AdminUserAccountStatus = 'active' | 'suspended' | 'restricted';
export type AdminUserSummaryKey =
  | 'all'
  | 'healie'
  | 'healer'
  | 'admin'
  | 'active'
  | 'suspended'
  | 'restricted'
  | 'unverified';

export type AdminUserListItem = {
  user_id: string;
  full_name: string;
  email: string | null;
  phone_number: string | null;
  role: AdminUserRole;
  account_status: AdminUserAccountStatus;
  email_verified: boolean;
  created_at: string | null;
  last_sign_in_at: string | null;
};

export type AdminUsersListResponse = {
  items: AdminUserListItem[];
  summary: Record<AdminUserSummaryKey, number>;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  role: AdminUserRoleFilter;
  search: string;
};

export type AdminUsersResponse =
  | AdminUsersListResponse
  | { success: true }
  | { error: string };

export type AdminUserMutationAction =
  | 'update_profile'
  | 'send_password_reset'
  | 'send_email_verification'
  | 'suspend_account'
  | 'restore_account'
  | 'restrict_account'
  | 'delete_account'
  | 'create_user';

export function normalizeAdminUserRoleFilter(
  value: string | null | undefined
): AdminUserRoleFilter {
  switch (value) {
    case 'healie':
    case 'patient':
      return 'healie';
    case 'healer':
    case 'doctor':
      return 'healer';
    case 'admin':
      return value;
    default:
      return 'all';
  }
}
