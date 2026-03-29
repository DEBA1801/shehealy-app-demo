import { isAdminSession } from '@/src/lib/adminClient';

export type AuthUserType = 'patient' | 'doctor';

type PatientMeResponse = {
  authenticated: boolean;
  profile_complete?: boolean;
};

type DoctorMeResponse = {
  authenticated: boolean;
  profile_complete?: boolean;
};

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

function getPatientDestination(nextPath: string | undefined, profileComplete: boolean): string {
  if (!profileComplete) {
    return buildOnboardingHref('patient', nextPath);
  }

  if (
    isSafeNextPath(nextPath) &&
    ['/patient', '/chat', '/saheli-session'].some((prefix) =>
      matchesRoutePrefix(nextPath, prefix)
    )
  ) {
    return nextPath;
  }

  return '/patient';
}

function getDoctorDestination(nextPath: string | undefined, profileComplete: boolean): string {
  if (!profileComplete) {
    return buildOnboardingHref('doctor', nextPath);
  }

  if (isSafeNextPath(nextPath) && matchesRoutePrefix(nextPath, '/doctor')) {
    return nextPath;
  }

  return '/doctor';
}

function getAdminDestination(nextPath: string | undefined): string {
  if (isSafeNextPath(nextPath) && matchesRoutePrefix(nextPath, '/admin')) {
    return nextPath;
  }

  return '/admin/doctors';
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

export async function resolveAuthenticatedDestination(params: {
  accessToken: string;
  userRole: unknown;
  nextPath?: string;
  typeHint?: AuthUserType;
}): Promise<string> {
  if (await isAdminSession(params.accessToken)) {
    return getAdminDestination(params.nextPath);
  }

  if (isDoctorRole(params.userRole) || params.typeHint === 'doctor') {
    const response = await fetch('/api/doctor/me', {
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
      },
    });

    if (!response.ok) {
      return buildAuthHref({ nextPath: params.nextPath, type: 'doctor' });
    }

    const data = (await response.json()) as DoctorMeResponse;
    return getDoctorDestination(params.nextPath, Boolean(data.profile_complete));
  }

  const response = await fetch('/api/patient/me', {
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
    },
  });

  if (!response.ok) {
    return buildAuthHref({ nextPath: params.nextPath, type: 'patient' });
  }

  const data = (await response.json()) as PatientMeResponse;
  return getPatientDestination(params.nextPath, Boolean(data.profile_complete));
}
