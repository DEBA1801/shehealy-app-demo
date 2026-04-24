import {
  SUPABASE_AUTH_COOKIE_NAME,
  deserializeSupabaseSessionCookie,
} from './supabaseCookieStorage.ts';

export function parseSupabaseSessionCookie(serialized: string | null | undefined) {
  return deserializeSupabaseSessionCookie(serialized);
}

export function getAccessTokenFromSerializedSupabaseSession(
  serialized: string | null | undefined
): string | null {
  const session = parseSupabaseSessionCookie(serialized);
  const token = session?.access_token;

  return typeof token === 'string' && token.length > 0 ? token : null;
}

export async function getAccessTokenFromRequestCookies(): Promise<string | null> {
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();

  return getAccessTokenFromSerializedSupabaseSession(
    cookieStore.get(SUPABASE_AUTH_COOKIE_NAME)?.value
  );
}
