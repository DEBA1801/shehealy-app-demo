do $$
declare
  specialization_seed record;
begin
  for specialization_seed in
    select *
    from (
      values
        ('Clinical Psychologists', 'clinical_psychologists', 'Clinical psychologists'),
        ('Counseling Psychologists', 'counseling_psychologists', 'Counseling psychologists'),
        ('Psychiatrists', 'psychiatrists', 'Psychiatrists'),
        ('Psychotherapists', 'psychotherapists', 'Psychotherapists'),
        ('Relationship Counselors', 'relationship_counselors', 'Relationship counselors'),
        ('Marriage Counselors', 'marriage_counselors', 'Marriage counselors'),
        ('Family Therapists', 'family_therapists', 'Family therapists'),
        ('Women''s Mental Health Specialists', 'womens_mental_health_specialists', 'Women''s mental health specialists'),
        ('Trauma Therapists', 'trauma_therapists', 'Trauma therapists'),
        ('Anxiety Specialists', 'anxiety_specialists', 'Anxiety specialists'),
        ('Depression Specialists', 'depression_specialists', 'Depression specialists'),
        ('Stress Management Experts', 'stress_management_experts', 'Stress management experts'),
        ('CBT (Cognitive Behavioral Therapy) Specialists', 'cbt_cognitive_behavioral_therapy_specialists', 'Cognitive Behavioral Therapy specialists'),
        ('Mindfulness Experts', 'mindfulness_experts', 'Mindfulness experts'),
        ('Grief & Loss Counselors', 'grief_loss_counselors', 'Grief and loss counselors'),
        ('Parenting Counselors', 'parenting_counselors', 'Parenting counselors'),
        ('Career Counselors', 'career_counselors', 'Career counselors'),
        ('Life Coaches', 'life_coaches', 'Life coaches'),
        ('Emotional Wellness Experts', 'emotional_wellness_experts', 'Emotional wellness experts')
    ) as seed(name, code, description)
  loop
    update public.medical_specializations
    set
      name = specialization_seed.name,
      description = specialization_seed.description,
      is_active = true
    where code = specialization_seed.code;

    if not found then
      insert into public.medical_specializations (name, code, description, is_active)
      values (
        specialization_seed.name,
        specialization_seed.code,
        specialization_seed.description,
        true
      );
    end if;
  end loop;
end
$$;
