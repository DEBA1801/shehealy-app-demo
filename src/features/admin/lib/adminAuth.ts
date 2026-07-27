import type { User } from '@supabase/supabase-js';

import { SESSION_EXPIRED_MESSAGE } from '../../../shared/lib/customerSafeErrors.ts';

import { getAuthAccountType } from '../../../shared/lib/authAccountType.ts';

export class AdminAuthError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'AdminAuthError';
    this.statusCode = statusCode;
  }
}

function getBearerToken(request: Request): string | null {
  const authorizationHeader = request.headers.get('authorization');

  if (!authorizationHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export function isAdminUser(user: {
  email?: string | null;
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
}): boolean {
  return getAuthAccountType(user) === 'admin';
}

export async function requireAdminUserFromRequest(request: Request): Promise<User> {
  const accessToken = getBearerToken(request);

  if (!accessToken) {
    throw new AdminAuthError('Please sign in as an admin to continue.', 401);
  }

  const [{ supabaseServer }, { withTimeout }] = await Promise.all([
    import('../../../../lib/supabase-server.ts'),
    import('../../../../lib/withTimeout.ts'),
  ]);
  const { data, error } = await withTimeout(
    supabaseServer.auth.getUser(accessToken),
    8000
  );

  if (error) {
    console.warn('Rejected invalid Admin session.', {
      code: error.code ?? null,
      status: error.status ?? null,
    });
    throw new AdminAuthError(SESSION_EXPIRED_MESSAGE, 401);
  }

  if (!data.user || !isAdminUser(data.user)) {
    throw new AdminAuthError('You do not have admin access.', 403);
  }

  return data.user;
}
