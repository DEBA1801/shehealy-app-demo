import type { User } from '@supabase/supabase-js';

import type { HealieProfileRecord } from './healieAuth.ts';
import { buildAuthHref, buildOnboardingHref } from '../../../shared/lib/authRouting.ts';
import { canUseHealieAccount, getAuthAccountType, type AuthAccountType } from '../../../shared/lib/authAccountType.ts';
import { getAccessTokenFromRequestCookies } from '../../../shared/lib/serverSupabaseSession.ts';

type HealieServerSession = {
  user: User;
  profile: HealieProfileRecord;
  fullName: string | null;
  consultationProfileComplete: boolean;
};

export function hasCompletedHealieProfile(
  profile: HealieProfileRecord | null
): boolean {
  return Boolean(profile);
}

export function getHealiePortalRedirectTarget(input: {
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

export function getHealieConsultationProfileRedirectTarget(input: {
  nextPath: string;
  consultationProfileComplete: boolean;
}): string | null {
  if (input.consultationProfileComplete) {
    return null;
  }

  return `/healie/profile?next=${encodeURIComponent(input.nextPath)}`;
}

export async function requireHealiePageSession(
  nextPath: string
): Promise<HealieServerSession> {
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
      getHealieConsultationProfileStatus,
      getHealieFullNameFromUser,
      getHealieProfileByUserId,
    },
    { getEffectiveHealieAdminControls },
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
    getHealieProfileByUserId(user.id),
    getEffectiveHealieAdminControls(user.id),
  ]);
  const redirectTarget = getHealiePortalRedirectTarget({
    nextPath,
    authenticated: true,
    userRole: accountType,
    profileComplete: hasCompletedHealieProfile(profile),
    accessSuspended: adminControls.access_status === 'suspended',
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  const fullName = getHealieFullNameFromUser(user);
  const consultationStatus = getHealieConsultationProfileStatus({
    fullName,
    profile,
  });

  return {
    user,
    profile: profile as HealieProfileRecord,
    fullName,
    consultationProfileComplete: consultationStatus.complete,
  };
}

export async function requireHealieConsultationProfile(
  nextPath: string
): Promise<HealieServerSession> {
  const session = await requireHealiePageSession(nextPath);
  const redirectTarget = getHealieConsultationProfileRedirectTarget({
    nextPath,
    consultationProfileComplete: session.consultationProfileComplete,
  });

  if (redirectTarget) {
    const { redirect } = await import('next/navigation');
    redirect(redirectTarget);
  }

  return session;
}
