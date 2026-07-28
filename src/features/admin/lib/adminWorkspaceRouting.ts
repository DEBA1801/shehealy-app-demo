export type AdminWorkspaceKey =
  | 'dashboard'
  | 'healers'
  | 'healies'
  | 'users'
  | 'appointments'
  | 'payments'
  | 'payments-analytics'
  | 'system_health_issues';

export type AdminWorkspaceRoute = {
  workspace: AdminWorkspaceKey;
  nextPath: string;
};

export function buildAdminWorkspaceNextPath(
  pathname: string,
  searchParams: URLSearchParams
): string {
  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function resolveAdminWorkspaceRoute(input: {
  pathname: string;
  searchParams: URLSearchParams;
}): AdminWorkspaceRoute {
  const nextPath = buildAdminWorkspaceNextPath(input.pathname, input.searchParams);
  const pathSegments = input.pathname.split('/').filter(Boolean);
  const workspaceParam = input.searchParams.get('workspace');
  const isHealerWorkspace =
    pathSegments[1] === 'healers' ||
    pathSegments[1] === 'healers' ||
    workspaceParam === 'healers' ||
    workspaceParam === 'healers';

  if (pathSegments[1] === 'system-health' && pathSegments[2] === 'issues') {
    return {
      workspace: 'system_health_issues',
      nextPath,
    };
  }

  if (isHealerWorkspace) {
    return {
      workspace: 'healers',
      nextPath,
    };
  }

  if (pathSegments[1] === 'healies' || workspaceParam === 'healies') {
    return {
      workspace: 'healies',
      nextPath,
    };
  }

  if (pathSegments[1] === 'users' || workspaceParam === 'users') {
    return {
      workspace: 'users',
      nextPath,
    };
  }

  if (pathSegments[1] === 'appointments' || workspaceParam === 'appointments') {
    return {
      workspace: 'appointments',
      nextPath,
    };
  }

  if (workspaceParam === 'payments-analytics') {
    return {
      workspace: 'payments-analytics',
      nextPath,
    };
  }

  if (pathSegments[1] === 'payments' || workspaceParam === 'payments') {
    return {
      workspace: 'payments',
      nextPath,
    };
  }

  return {
    workspace: 'dashboard',
    nextPath,
  };
}
