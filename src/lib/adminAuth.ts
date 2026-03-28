import type { User } from '@supabase/supabase-js';

import { supabaseServer } from '@/lib/supabase-server';

export class AdminAuthError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'AdminAuthError';
    this.statusCode = statusCode;
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(new Error('Supabase request timed out.'));
      }, timeoutMs);
    }),
  ]);
}

function getBearerToken(request: Request): string | null {
  const authorizationHeader = request.headers.get('authorization');

  if (!authorizationHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function isAdminUser(user: User): boolean {
  const role =
    typeof user.user_metadata?.role === 'string' ? user.user_metadata.role : null;

  if (role === 'admin') {
    return true;
  }

  const adminEmails = (process.env.SHEHEALY_ADMIN_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  return Boolean(user.email && adminEmails.includes(user.email.toLowerCase()));
}

export async function requireAdminUserFromRequest(request: Request): Promise<User> {
  const accessToken = getBearerToken(request);

  if (!accessToken) {
    throw new AdminAuthError('Please sign in as an admin to continue.', 401);
  }

  const { data, error } = await withTimeout(
    supabaseServer.auth.getUser(accessToken),
    8000
  );

  if (error) {
    throw new AdminAuthError(
      error.message || 'Your session is invalid or expired.',
      401
    );
  }

  if (!data.user || !isAdminUser(data.user)) {
    throw new AdminAuthError('You do not have admin access.', 403);
  }

  return data.user;
}
