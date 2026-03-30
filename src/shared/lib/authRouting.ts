export type AuthUserType = 'patient' | 'doctor';

type PatientMeResponse = {
  authenticated: boolean;
  profile_complete?: boolean;
};

type DoctorMeResponse = {
  authenticated: boolean;
  profile_complete?: boolean;
};

type ProfileResponse = PatientMeResponse | DoctorMeResponse;

const destinationConfig = {
  patient: {
    meEndpoint: '/api/patient/me',
    authType: 'patient' as const,
    defaultPath: '/patient',
    allowedPrefixes: ['/patient', '/chat', '/saheli-session'],
  },
  doctor: {
    meEndpoint: '/api/doctor/me',
    authType: 'doctor' as const,
    defaultPath: '/doctor',
    allowedPrefixes: ['/doctor'],
  },
} satisfies Record<
  AuthUserType,
  {
    meEndpoint: string;
    authType: AuthUserType;
    defaultPath: string;
    allowedPrefixes: string[];
  }
>;

function isSafeNextPath(value: string | undefined): value is string {
  return Boolean(value && value.startsWith('/') && !value.startsWith('//'));
}

function matchesRoutePrefix(nextPath: string, prefix: string): boolean {
  return (
    nextPath === prefix ||
    nextPath.startsWith(`${prefix}/`) ||
    nextPath.startsWith(`${prefix}?`) ||
    nextPath.startsWith(`${prefix}#`)
  );
}

function getDestinationForProfile(
  type: AuthUserType,
  nextPath: string | undefined,
  profileComplete: boolean
): string {
  const config = destinationConfig[type];

  if (!profileComplete) {
    return buildOnboardingHref(type, nextPath);
  }

  if (
    isSafeNextPath(nextPath) &&
    config.allowedPrefixes.some((prefix) => matchesRoutePrefix(nextPath, prefix))
  ) {
    return nextPath;
  }

  return config.defaultPath;
}

function getAdminDestination(nextPath: string | undefined): string {
  if (isSafeNextPath(nextPath) && matchesRoutePrefix(nextPath, '/admin')) {
    return nextPath;
  }

  return '/admin/doctors';
}

async function isAdminSession(accessToken: string): Promise<boolean> {
  const response = await fetch('/api/admin/me', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    return false;
  }

  const data = (await response.json()) as { authenticated?: boolean };
  return data.authenticated === true;
}

export function buildAuthHref(params?: {
  nextPath?: string;
  type?: AuthUserType;
}): string {
  const searchParams = new URLSearchParams();

  if (params?.type) {
    searchParams.set('type', params.type);
  }

  if (isSafeNextPath(params?.nextPath)) {
    searchParams.set('next', params.nextPath);
  }

  const query = searchParams.toString();
  return query ? `/auth?${query}` : '/auth';
}

export function buildOnboardingHref(type: AuthUserType, nextPath?: string): string {
  const searchParams = new URLSearchParams();

  if (isSafeNextPath(nextPath)) {
    searchParams.set('next', nextPath);
  }

  const query = searchParams.toString();
  const basePath = type === 'doctor' ? '/doctor/onboarding' : '/patient/onboarding';
  return query ? `${basePath}?${query}` : basePath;
}

export function normalizeAuthTypeHint(value: string | undefined): AuthUserType {
  return value === 'doctor' ? 'doctor' : 'patient';
}

export function isDoctorRole(role: unknown): boolean {
  return role === 'doctor';
}

async function fetchProfileCompletion(
  type: AuthUserType,
  accessToken: string
): Promise<boolean | null> {
  const response = await fetch(destinationConfig[type].meEndpoint, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as ProfileResponse;
  return Boolean(data.profile_complete);
}

export async function resolveAuthenticatedDestination(params: {
  accessToken: string;
  userRole: unknown;
  nextPath?: string;
  typeHint?: AuthUserType;
}): Promise<string> {
  if (await isAdminSession(params.accessToken)) {
    return getAdminDestination(params.nextPath);
  }

  const resolvedType: AuthUserType =
    isDoctorRole(params.userRole) || params.typeHint === 'doctor' ? 'doctor' : 'patient';
  const profileComplete = await fetchProfileCompletion(resolvedType, params.accessToken);

  if (profileComplete === null) {
    return buildAuthHref({ nextPath: params.nextPath, type: resolvedType });
  }

  return getDestinationForProfile(resolvedType, params.nextPath, profileComplete);
}
