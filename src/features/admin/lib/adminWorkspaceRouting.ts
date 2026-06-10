export type AdminWorkspaceKey =
  | 'dashboard'
  | 'doctors'
  | 'patients'
  | 'users'
  | 'appointments'
  | 'payments'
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
    pathSegments[1] === 'doctors' ||
    workspaceParam === 'healers' ||
    workspaceParam === 'doctors';

  if (pathSegments[1] === 'system-health' && pathSegments[2] === 'issues') {
    return {
      workspace: 'system_health_issues',
      nextPath,
    };
  }

  if (isHealerWorkspace) {
    return {
      workspace: 'doctors',
      nextPath,
    };
  }

  if (pathSegments[1] === 'patients' || workspaceParam === 'patients') {
    return {
      workspace: 'patients',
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
