import type { User } from '@supabase/supabase-js';

import type { DoctorProfileRecord } from './doctorAuth.ts';
import { buildAuthHref } from '../../../shared/lib/authRouting.ts';
import { getAccessTokenFromRequestCookies } from '../../../shared/lib/serverSupabaseSession.ts';

export function hasCompletedDoctorProfile(
  profile: DoctorProfileRecord | null
): boolean {
  return Boolean(profile);
}

export function getDoctorPortalRedirectTarget(input: {
  nextPath: string;
  userRole: string | null;
  profileComplete: boolean;
}): string | null {
  if (!input.userRole || input.userRole !== 'doctor') {
    return buildAuthHref({ nextPath: input.nextPath, type: 'doctor' });
  }

  if (!input.profileComplete) {
    return '/doctor/onboarding';
  }

  return null;
}

export async function requireDoctorPageSession(nextPath: string): Promise<{
  user: User;
  profile: DoctorProfileRecord;
}> {
  const accessToken = await getAccessTokenFromRequestCookies();
  const { redirect } = await import('next/navigation');
  const authHref = buildAuthHref({ nextPath, type: 'doctor' });

  if (!accessToken) {
    redirect(authHref);
    throw new Error('Redirecting to doctor sign-in.');
  }

  const [{ supabaseServer }, { getDoctorProfileByUserId }] = await Promise.all([
    import('../../../../lib/supabase-server.ts'),
    import('./doctorAuth.ts'),
  ]);
  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    redirect(authHref);
    throw new Error('Redirecting to doctor sign-in.');
  }

  const user = data.user;
  const role =
    typeof user.user_metadata?.role === 'string' ? user.user_metadata.role : null;
  const profile = await getDoctorProfileByUserId(user.id);
  const redirectTarget = getDoctorPortalRedirectTarget({
    nextPath,
    userRole: role,
    profileComplete: hasCompletedDoctorProfile(profile),
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  return {
    user,
    profile: profile as DoctorProfileRecord,
  };
}
