import type { User } from '@supabase/supabase-js';

import type { HealerProfileRecord } from './healerAuth.ts';
import { buildAuthHref } from '../../../shared/lib/authRouting.ts';
import { getAccessTokenFromRequestCookies } from '../../../shared/lib/serverSupabaseSession.ts';

export function hasCompletedHealerProfile(
  profile: HealerProfileRecord | null
): boolean {
  return Boolean(profile);
}

export function getHealerPortalRedirectTarget(input: {
  nextPath: string;
  userRole: string | null;
  profileComplete: boolean;
}): string | null {
  const isHealerRole =
    input.userRole === 'healer' ||
    input.userRole === 'healer' ||
    (!input.userRole && input.profileComplete);

  if (!isHealerRole) {
    return buildAuthHref({ nextPath: input.nextPath, type: 'healer' });
  }

  if (!input.profileComplete) {
    return '/healer/onboarding';
  }

  return null;
}

export async function requireHealerPageSession(nextPath: string): Promise<{
  user: User;
  profile: HealerProfileRecord;
}> {
  const accessToken = await getAccessTokenFromRequestCookies();
  const { redirect } = await import('next/navigation');
  const authHref = buildAuthHref({ nextPath, type: 'healer' });

  if (!accessToken) {
    redirect(authHref);
    throw new Error('Redirecting to healer sign-in.');
  }

  const [
    { supabaseServer },
    { getHealerProfileByUserId },
    { getHealerRecurringAvailabilityRule },
  ] = await Promise.all([
    import('../../../../lib/supabase-server.ts'),
    import('./healerAuth.ts'),
    import('../../../shared/lib/healerRecurringAvailability.ts'),
  ]);
  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    redirect(authHref);
    throw new Error('Redirecting to healer sign-in.');
  }

  const user = data.user;
  const role =
    typeof user.user_metadata?.role === 'string' ? user.user_metadata.role : null;
  const profile = await getHealerProfileByUserId(user.id);
  const recurringAvailability = profile
    ? await getHealerRecurringAvailabilityRule(user.id)
    : null;
  const redirectTarget = getHealerPortalRedirectTarget({
    nextPath,
    userRole: role,
    profileComplete: Boolean(profile) && Boolean(recurringAvailability),
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  return {
    user,
    profile: profile as HealerProfileRecord,
  };
}
