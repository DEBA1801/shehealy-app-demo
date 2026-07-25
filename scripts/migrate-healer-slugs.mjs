import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
  console.error('Missing env vars: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseSecretKey);

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

async function generateUniqueHealerSlug(fullName, userId, takenSlugs) {
  const baseSlug = slugify(fullName) || 'healer';

  if (!takenSlugs.has(baseSlug)) {
    return baseSlug;
  }

  let suffix = 2;
  while (takenSlugs.has(`${baseSlug}-${suffix}`)) {
    suffix++;
  }

  return `${baseSlug}-${suffix}`;
}

async function migrateSlugs() {
  console.log('Fetching all healer profiles...');
  const { data: healerProfiles, error: profilesError } = await supabase
    .from('healer_profiles')
    .select('user_id, slug');

  if (profilesError) {
    console.error('Failed to fetch healer profiles:', profilesError);
    process.exit(1);
  }

  console.log(`Found ${healerProfiles.length} healer profiles.`);

  console.log('Fetching all user profiles...');
  const { data: profiles, error: usersError } = await supabase
    .from('profiles')
    .select('id, full_name');

  if (usersError) {
    console.error('Failed to fetch user profiles:', usersError);
    process.exit(1);
  }

  const nameMap = new Map(profiles.map((p) => [p.id, p.full_name]));

  // Track slugs that have already been assigned (either migrated in this run or kept if they are not being migrated)
  const takenSlugs = new Set();
  
  // We'll perform the migration in a predictable way.
  // First, compile the final slugs.
  const migrationQueue = [];
  
  for (const healer of healerProfiles) {
    const fullName = nameMap.get(healer.user_id) || 'Healer';
    // Generate new unique slug
    const newSlug = await generateUniqueHealerSlug(fullName, healer.user_id, takenSlugs);
    takenSlugs.add(newSlug);
    migrationQueue.push({
      userId: healer.user_id,
      oldSlug: healer.slug,
      newSlug,
    });
  }

  console.log('Starting migration...');

  for (const item of migrationQueue) {
    if (item.oldSlug === item.newSlug) {
      console.log(`Slug for user ${item.userId} is already up to date: ${item.newSlug}`);
      continue;
    }

    console.log(`Migrating user ${item.userId}: ${item.oldSlug} -> ${item.newSlug}`);

    // Update healer_profiles
    const { error: updateError } = await supabase
      .from('healer_profiles')
      .update({ slug: item.newSlug })
      .eq('user_id', item.userId);

    if (updateError) {
      console.error(`Failed to update slug for user ${item.userId}:`, updateError);
      continue;
    }

    console.log(`Successfully migrated healer profile to ${item.newSlug}`);
  }

  console.log('Migration completed successfully.');
}

migrateSlugs().catch((err) => {
  console.error('Unhandled error during migration:', err);
  process.exit(1);
});
