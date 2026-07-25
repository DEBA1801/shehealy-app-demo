import { supabaseServer } from '../../../lib/supabase-server.ts';

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export async function generateUniqueHealerSlug(
  fullName: string,
  userId: string,
  supabaseClient = supabaseServer
): Promise<string> {
  const baseSlug = slugify(fullName) || 'healer';

  // Query all healer profiles that have a slug matching the base slug prefix
  const { data, error } = await supabaseClient
    .from('healer_profiles')
    .select('slug, user_id')
    .or(`slug.eq.${baseSlug},slug.like.${baseSlug}-%`);

  if (error) {
    console.error('Error querying existing slugs:', error);
    // Fallback if db query fails
    return `${baseSlug}-${userId.slice(0, 6)}`;
  }

  // Get set of slugs taken by other users
  const takenSlugs = new Set(
    (data ?? [])
      .filter((row: any) => row.user_id !== userId)
      .map((row: any) => row.slug)
  );

  if (!takenSlugs.has(baseSlug)) {
    return baseSlug;
  }

  let suffix = 2;
  while (takenSlugs.has(`${baseSlug}-${suffix}`)) {
    suffix++;
  }

  return `${baseSlug}-${suffix}`;
}
