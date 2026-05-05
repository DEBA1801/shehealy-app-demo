'use client';

import { supabase } from '@/lib/supabase';
import { clearRememberedAdminSession } from '@/src/shared/lib/authRouting';

export async function performGlobalSignOut(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'global' });
  } catch (error) {
    console.error('Failed to sign out globally:', error);
  } finally {
    clearRememberedAdminSession();
    await supabase.auth.signOut({ scope: 'local' });
  }
}
