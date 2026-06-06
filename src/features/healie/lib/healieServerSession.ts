import type { User } from '@supabase/supabase-js';

import type { PatientProfileRecord } from './healieAuth.ts';
import { buildAuthHref, buildOnboardingHref } from '../../../shared/lib/authRouting.ts';
import { canUseHealieAccount, getAuthAccountType, type AuthAccountType } from '../../../shared/lib/authAccountType.ts';
import { getAccessTokenFromRequestCookies } from '../../../shared/lib/serverSupabaseSession.ts';

type PatientServerSession = {
  user: User;
  profile: PatientProfileRecord;
  fullName: string | null;
  consultationProfileComplete: boolean;
};

export function hasCompletedPatientProfile(
  profile: PatientProfileRecord | null
): boolean {
  return Boolean(profile);
}

export function getPatientPortalRedirectTarget(input: {
  nextPath: string;
  authenticated: boolean;
  userRole?: AuthAccountType | string | null;
  profileComplete: boolean;
  accessSuspended: boolean;
}): string | null {
  if (
    !input.authenticated ||
    input.accessSuspended ||
    !canUseHealieAccount(
      input.userRole === 'healie' || input.userRole === 'patient' || input.userRole === 'doctor' || input.userRole === 'admin'
        ? input.userRole
        : null
    )
  ) {
    return buildAuthHref({ nextPath: input.nextPath });
  }

  if (!input.profileComplete) {
    return buildOnboardingHref('healie', input.nextPath);
  }

  return null;
}

export function getPatientConsultationProfileRedirectTarget(input: {
  nextPath: string;
  consultationProfileComplete: boolean;
}): string | null {
  if (input.consultationProfileComplete) {
    return null;
  }

  return `/healie/profile?next=${encodeURIComponent(input.nextPath)}`;
}

export async function requirePatientPageSession(
  nextPath: string
): Promise<PatientServerSession> {
  const accessToken = await getAccessTokenFromRequestCookies();
  const { redirect } = await import('next/navigation');
  const authHref = buildAuthHref({ nextPath });

  if (!accessToken) {
    redirect(authHref);
    throw new Error('Redirecting to Healie sign-in.');
  }

  const [
    { supabaseServer },
    {
      getPatientConsultationProfileStatus,
      getPatientFullNameFromUser,
      getPatientProfileByUserId,
    },
    { getEffectivePatientAdminControls },
  ] = await Promise.all([
    import('../../../../lib/supabase-server.ts'),
    import('./healieAuth.ts'),
    import('./healieAdminControls.ts'),
  ]);
  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    redirect(authHref);
    throw new Error('Redirecting to Healie sign-in.');
  }

  const user = data.user;
  const accountType = getAuthAccountType(user);
  const [profile, adminControls] = await Promise.all([
    getPatientProfileByUserId(user.id),
    getEffectivePatientAdminControls(user.id),
  ]);
  const redirectTarget = getPatientPortalRedirectTarget({
    nextPath,
    authenticated: true,
    userRole: accountType,
    profileComplete: hasCompletedPatientProfile(profile),
    accessSuspended: adminControls.access_status === 'suspended',
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  const fullName = getPatientFullNameFromUser(user);
  const consultationStatus = getPatientConsultationProfileStatus({
    fullName,
    profile,
  });

  return {
    user,
    profile: profile as PatientProfileRecord,
    fullName,
    consultationProfileComplete: consultationStatus.complete,
  };
}

export async function requirePatientConsultationProfile(
  nextPath: string
): Promise<PatientServerSession> {
  const session = await requirePatientPageSession(nextPath);
  const redirectTarget = getPatientConsultationProfileRedirectTarget({
    nextPath,
    consultationProfileComplete: session.consultationProfileComplete,
  });

  if (redirectTarget) {
    const { redirect } = await import('next/navigation');
    redirect(redirectTarget);
  }

  return session;
}
