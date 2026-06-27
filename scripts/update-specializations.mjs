import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
  console.error('Missing env vars: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseSecretKey);

const newSpecializations = [
  { name: 'Psychiatrist', code: 'psychiatrist', description: 'Psychiatrist', is_active: true },
  { name: 'Clinical Psychologist', code: 'clinical_psychologist', description: 'Clinical Psychologist', is_active: true },
  { name: 'Counseller Psychologist', code: 'counseller_psychologist', description: 'Counseller Psychologist', is_active: true },
  { name: 'CBT specialist', code: 'cbt_specialist', description: 'CBT specialist', is_active: true },
  { name: 'Relationship Counseller', code: 'relationship_counseller', description: 'Relationship Counseller', is_active: true },
  { name: 'Career counseller', code: 'career_counseller', description: 'Career counseller', is_active: true },
  { name: 'Trauma and Grief therapist-PTSD Rehabilator', code: 'trauma_grief_therapist_ptsd_rehabilator', description: 'Trauma and Grief therapist-PTSD Rehabilator', is_active: true },
  { name: 'Mindfullness and Emotional wellness Expert', code: 'mindfullness_emotional_wellness_expert', description: 'Mindfullness and Emotional wellness Expert', is_active: true },
  { name: 'Nutrition and Dietician', code: 'nutrition_dietician', description: 'Nutrition and Dietician', is_active: true }
];

async function updateSpecializations() {
  console.log('Deactivating existing medical specializations...');
  
  // Deactivate all existing medical specializations
  const { error: deactivateError } = await supabase
    .from('medical_specializations')
    .update({ is_active: false })
    .neq('id', 0); // Update all

  if (deactivateError) {
    console.error('Failed to deactivate old specializations:', deactivateError);
    process.exit(1);
  }

  console.log('Inserting or activating new specializations...');

  for (const item of newSpecializations) {
    // Check if specialization already exists by code
    const { data: existing, error: findError } = await supabase
      .from('medical_specializations')
      .select('id')
      .eq('code', item.code)
      .maybeSingle();

    if (findError) {
      console.error(`Error looking up code ${item.code}:`, findError);
      continue;
    }

    if (existing) {
      // Update name, description and reactivate
      const { error: updateError } = await supabase
        .from('medical_specializations')
        .update({
          name: item.name,
          description: item.description,
          is_active: true
        })
        .eq('id', existing.id);

      if (updateError) {
        console.error(`Error updating code ${item.code}:`, updateError);
      } else {
        console.log(`Activated/Updated: ${item.name} (${item.code})`);
      }
    } else {
      // Insert new one
      const { error: insertError } = await supabase
        .from('medical_specializations')
        .insert(item);

      if (insertError) {
        console.error(`Error inserting code ${item.code}:`, insertError);
      } else {
        console.log(`Inserted: ${item.name} (${item.code})`);
      }
    }
  }

  console.log('Completed specialization update successfully.');
}

updateSpecializations().catch((err) => {
  console.error('Unhandled error during update:', err);
  process.exit(1);
});
