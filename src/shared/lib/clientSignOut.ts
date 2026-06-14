'use client';

import { supabase } from '@/lib/supabase';
import { clearRememberedAdminSession } from '@/src/shared/lib/authRouting';
import { clearClientSessionCache } from '@/src/shared/lib/clientSession';

export async function performGlobalSignOut(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'global' });
  } catch (error) {
    console.error('Failed to sign out globally:', error);
  } finally {
    clearClientSessionCache();
    clearRememberedAdminSession();
    await supabase.auth.signOut({ scope: 'local' });
  }
}
