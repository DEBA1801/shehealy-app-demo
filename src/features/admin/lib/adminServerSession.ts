import type { User } from '@supabase/supabase-js';

import { buildAdminAuthHref } from '../../../shared/lib/authRouting.ts';
import { getAccessTokenFromRequestCookies } from '../../../shared/lib/serverSupabaseSession.ts';
import { isAdminUser } from './adminAuth.ts';

export { isAdminUser };

export function getAdminPortalRedirectTarget(input: {
  nextPath: string;
  authenticated: boolean;
  hasAdminAccess: boolean;
}): string | null {
  if (!input.authenticated || !input.hasAdminAccess) {
    return buildAdminAuthHref(input.nextPath);
  }

  return null;
}

export async function requireAdminPageSession(nextPath: string): Promise<User> {
  const accessToken = await getAccessTokenFromRequestCookies();
  const { redirect } = await import('next/navigation');
  const authHref = buildAdminAuthHref(nextPath);

  if (!accessToken) {
    redirect(authHref);
    throw new Error('Redirecting to admin sign-in.');
  }

  const { supabaseServer } = await import('../../../../lib/supabase-server.ts');
  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    redirect(authHref);
    throw new Error('Redirecting to admin sign-in.');
  }

  const redirectTarget = getAdminPortalRedirectTarget({
    nextPath,
    authenticated: true,
    hasAdminAccess: isAdminUser(data.user),
  });

  if (redirectTarget) {
    redirect(redirectTarget);
    throw new Error('Redirecting to admin sign-in.');
  }

  return data.user;
}
