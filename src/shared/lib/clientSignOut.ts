'use client';

import { supabase } from '@/lib/supabase';

export async function performGlobalSignOut(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'global' });
  } catch (error) {
    console.error('Failed to sign out globally:', error);
  } finally {
    await supabase.auth.signOut({ scope: 'local' });
  }
}
