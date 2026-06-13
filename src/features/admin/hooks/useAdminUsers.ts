'use client';

import { useEffect, useRef, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type {
  AdminUserListItem,
  AdminUserMutationAction,
  AdminUserRole,
  AdminUserRoleFilter,
  AdminUsersListResponse,
  AdminUsersResponse,
} from '@/src/features/admin/lib/adminUsers';

type UseAdminUsersParams = {
  nextPath: string;
  role: AdminUserRoleFilter;
  search: string;
  page: number;
  limit: number;
};

type UsersState = {
  items: AdminUserListItem[];
  summary: AdminUsersListResponse['summary'];
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  role: AdminUserRoleFilter;
  search: string;
};

type MutateAdminUserInput = {
  action: Exclude<AdminUserMutationAction, 'create_user'>;
  user_id: string;
  role: AdminUserRole;
  full_name?: string;
  email?: string;
  phone_number?: string;
  reason?: string;
};

type CreateAdminUserInput = {
  role: Exclude<AdminUserRole, 'admin'>;
  full_name: string;
  email: string;
  password: string;
  phone_number: string;
};

const EMPTY_SUMMARY: UsersState['summary'] = {
  all: 0,
  healie: 0,
  healer: 0,
  admin: 0,
  active: 0,
  suspended: 0,
  restricted: 0,
  unverified: 0,
};

function buildEmptyRoster(params: UseAdminUsersParams): UsersState {
  return {
    items: [],
    summary: EMPTY_SUMMARY,
    page: params.page,
    limit: params.limit,
    total: 0,
    has_more: false,
    role: params.role,
    search: params.search,
  };
}

function matchesRosterParams(
  roster: UsersState | null | undefined,
  params: UseAdminUsersParams
): roster is UsersState {
  return Boolean(
    roster &&
      roster.role === params.role &&
      roster.search === params.search &&
      roster.page === params.page &&
      roster.limit === params.limit
  );
}

export function useAdminUsers(
  params: UseAdminUsersParams,
  initialUsers?: UsersState | null
) {
  const initialMatches = matchesRosterParams(initialUsers, params);
  const hasConsumedInitialRef = useRef(false);

  const [users, setUsers] = useState<UsersState>(
    () => (initialMatches ? initialUsers : null) ?? buildEmptyRoster(params)
  );
  const [loading, setLoading] = useState(() => !initialMatches);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actioningUserId, setActioningUserId] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);

  async function requestUsers(nextParams: UseAdminUsersParams): Promise<UsersState> {
    const query = new URLSearchParams({
      role: nextParams.role,
      search: nextParams.search,
      page: String(nextParams.page),
      limit: String(nextParams.limit),
    });
    const data = await adminFetchJson<AdminUsersResponse>(
      `/api/admin/users?${query.toString()}`,
      {
        nextPath: nextParams.nextPath,
        method: 'GET',
      }
    );

    if (!('items' in data)) {
      throw new Error('Failed to load admin users.');
    }

    return data;
  }

  async function refreshUsers(nextParams = params): Promise<UsersState> {
    const data = await requestUsers(nextParams);
    setUsers(data);
    return data;
  }

  useEffect(() => {
    let active = true;

    async function loadUsers() {
      if (initialMatches && initialUsers && !hasConsumedInitialRef.current) {
        hasConsumedInitialRef.current = true;
        setUsers(initialUsers);
        setLoading(false);
        setRefreshing(false);
        setError(null);
        return;
      }

      setLoading(true);
      setRefreshing(false);
      setError(null);

      try {
        const data = await requestUsers(params);

        if (!active) {
          return;
        }

        setUsers(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Failed to load admin users.'
        );
        setUsers(buildEmptyRoster(params));
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadUsers();

    return () => {
      active = false;
    };
  }, [
    initialMatches,
    initialUsers,
    params.limit,
    params.nextPath,
    params.page,
    params.role,
    params.search,
  ]);

  async function createUser(input: CreateAdminUserInput): Promise<void> {
    setCreatingUser(true);
    setError(null);

    try {
      const response = await adminFetchJson<AdminUsersResponse>('/api/admin/users', {
        nextPath: params.nextPath,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(input),
      });

      if (!('success' in response) || !response.success) {
        throw new Error(
          'error' in response ? response.error : 'Failed to create the user.'
        );
      }

      setRefreshing(true);
      await refreshUsers();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Failed to create the user.'
      );
      throw caughtError;
    } finally {
      setCreatingUser(false);
      setRefreshing(false);
    }
  }

  async function mutateUser(input: MutateAdminUserInput): Promise<void> {
    setActioningUserId(input.user_id);
    setError(null);

    try {
      const response = await adminFetchJson<AdminUsersResponse>('/api/admin/users', {
        nextPath: params.nextPath,
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(input),
      });

      if (!('success' in response) || !response.success) {
        throw new Error(
          'error' in response ? response.error : 'Failed to update the user.'
        );
      }

      setRefreshing(true);
      await refreshUsers();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Failed to update the user.'
      );
      throw caughtError;
    } finally {
      setActioningUserId(null);
      setRefreshing(false);
    }
  }

  return {
    users,
    loading,
    refreshing,
    error,
    actioningUserId,
    creatingUser,
    refreshUsers,
    createUser,
    mutateUser,
  };
}
