'use client';

import { supabase } from '@/lib/supabase';
import { clearRememberedAdminSession } from '@/src/shared/lib/authRouting';
import { clearClientSessionCache } from '@/src/shared/lib/clientSession';
import { clearBrowserSupabaseSessionArtifacts } from '@/src/shared/lib/supabaseCookieStorage';

export async function performGlobalSignOut(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'global' });
  } catch (error) {
    console.error('Failed to sign out globally:', error);
  } finally {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      console.error('Failed to clear the local Supabase session:', error);
    } finally {
      clearBrowserSupabaseSessionArtifacts();
      clearClientSessionCache();
      clearRememberedAdminSession();
    }
  }
}
