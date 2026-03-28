import { supabaseServer } from '@/lib/supabase-server';

export type DoctorLanguage = string;
export type DoctorConsultationMode = 'chat' | 'voice' | 'video' | 'in_person';

export type DoctorSlotRecord = {
  id: string;
  label: string;
  startsAt: string;
  endsAt: string;
  mode: DoctorConsultationMode;
  locationLabel: string | null;
  meetingProvider: string | null;
};

export type DoctorRecord = {
  id: string;
  userId: string;
  name: string;
  slug: string;
  title: string;
  specialization: string;
  focusAreas: string[];
  experienceYears: number;
  languages: DoctorLanguage[];
  consultationModes: DoctorConsultationMode[];
  availabilityLabel: string;
  nextAvailable: string;
  city: string;
  bio: string;
  credentials: string[];
  careStyle: string[];
  idealFor: string[];
  sessionOverview: string;
  slots: DoctorSlotRecord[];
  feeAmount: number | null;
  feeCurrency: string | null;
};

type DoctorProfileRecord = {
  user_id: string;
  slug: string;
  license_number: string | null;
  years_experience: number | null;
  bio: string | null;
  languages: string[] | null;
  consultation_modes: DoctorConsultationMode[] | null;
  is_accepting_patients: boolean | null;
  fee_amount: number | null;
  fee_currency: string | null;
};

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

type SlotRecord = {
  id: string;
  doctor_user_id: string;
  starts_at: string;
  ends_at: string;
  mode: DoctorConsultationMode;
  status: string | null;
  location_label: string | null;
  meeting_provider: string | null;
};

type DoctorContent = {
  specialization: string;
  focusAreas: string[];
  city: string;
  credentials: string[];
  careStyle: string[];
  idealFor: string[];
  sessionOverview: string;
  title?: string;
};

const FALLBACK_DOCTOR_CONTENT: Record<string, DoctorContent> = {
  'ananya-sen': {
    title: 'Consultant Psychiatrist',
    specialization: 'Emotional health and anxiety support',
    focusAreas: ['Anxiety', 'Burnout', 'Mood support', 'Work stress'],
    city: 'Kolkata',
    credentials: [
      'Women-focused emotional health practice',
      'Structured outpatient support for stress and overwhelm',
    ],
    careStyle: ['Structured', 'Calm', 'Supportive', 'Practical'],
    idealFor: [
      'Anxiety affecting daily routines',
      'Burnout and emotional exhaustion',
      'Patients seeking clear next steps',
    ],
    sessionOverview:
      'Sessions with Dr. Sen are a good fit when someone wants a grounded conversation that still leads toward practical next actions.',
  },
  'meera-iyer': {
    title: 'Clinical Psychologist',
    specialization: 'Therapy-led support for life transitions',
    focusAreas: ['Postpartum stress', 'Relationship strain', 'Identity shifts'],
    city: 'Bengaluru',
    credentials: [
      'Therapy-focused care for life transitions',
      'Support for motherhood, self-worth, and emotional regulation',
    ],
    careStyle: ['Reflective', 'Therapy-led', 'Gentle', 'Patient'],
    idealFor: [
      'Postpartum emotional shifts',
      'Relationship and identity changes',
      'Patients wanting deeper reflective support',
    ],
    sessionOverview:
      'Dr. Iyer tends to work well for women who want space to process life changes with warmth, depth, and emotional clarity.',
  },
  'rhea-kapoor': {
    title: 'Women’s Mental Health Specialist',
    specialization: 'High-intensity emotional distress follow-up',
    focusAreas: ['Panic', 'Sleep disruption', 'Persistent sadness', 'Escalation support'],
    city: 'Delhi',
    credentials: [
      'Crisis-sensitive women’s mental health support',
      'Higher-acuity emotional follow-up care',
    ],
    careStyle: ['Direct', 'Stabilizing', 'Urgent-support oriented', 'Compassionate'],
    idealFor: [
      'Elevated Saheli concern signals',
      'Sleep disruption and panic symptoms',
      'When faster follow-up feels important',
    ],
    sessionOverview:
      'Dr. Kapoor is best when the next step needs to feel both compassionate and clinically steady after a difficult assessment or escalating conversation.',
  },
};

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

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Time unavailable';
  }

  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatModeLabel(mode: DoctorConsultationMode): string {
  switch (mode) {
    case 'voice':
      return 'Voice';
    case 'video':
      return 'Video';
    case 'chat':
      return 'Chat';
    case 'in_person':
      return 'In person';
    default:
      return mode;
  }
}

async function loadDoctorProfiles(): Promise<DoctorProfileRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .select(
          'user_id, slug, license_number, years_experience, bio, languages, consultation_modes, is_accepting_patients, fee_amount, fee_currency'
        )
        .eq('verification_status', 'verified')
        .eq('is_accepting_patients', true)
        .order('years_experience', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load doctor profiles.');
  }

  return (data ?? []) as DoctorProfileRecord[];
}

async function loadProfiles(profileIds: string[]): Promise<Map<string, ProfileRecord>> {
  if (profileIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('profiles')
        .select('id, full_name')
        .in('id', profileIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load profile records.');
  }

  return new Map(((data ?? []) as ProfileRecord[]).map((entry) => [entry.id, entry]));
}

async function loadDoctorSlots(doctorUserIds: string[]): Promise<Map<string, SlotRecord[]>> {
  if (doctorUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .select(
          'id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider'
        )
        .in('doctor_user_id', doctorUserIds)
        .eq('status', 'available')
        .order('starts_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load doctor availability slots.');
  }

  const grouped = new Map<string, SlotRecord[]>();

  for (const slot of (data ?? []) as SlotRecord[]) {
    const current = grouped.get(slot.doctor_user_id) ?? [];
    current.push(slot);
    grouped.set(slot.doctor_user_id, current);
  }

  return grouped;
}

function buildDoctorRecord(
  profile: DoctorProfileRecord,
  person: ProfileRecord | undefined,
  slots: SlotRecord[]
): DoctorRecord {
  const content = FALLBACK_DOCTOR_CONTENT[profile.slug] ?? {
    specialization: 'Verified SheHealy doctor',
    focusAreas: ['Emotional support'],
    city: 'Online',
    credentials: ['Verified doctor on SheHealy'],
    careStyle: ['Supportive'],
    idealFor: ['Patients looking for guided follow-up care'],
    sessionOverview:
      'This doctor profile is available for consultation and follow-up care through SheHealy.',
  };

  const mappedSlots = slots.map<DoctorSlotRecord>((slot) => ({
    id: slot.id,
    label: formatDateTime(slot.starts_at),
    startsAt: slot.starts_at,
    endsAt: slot.ends_at,
    mode: slot.mode,
    locationLabel: slot.location_label,
    meetingProvider: slot.meeting_provider,
  }));

  const firstSlot = mappedSlots[0];

  return {
    id: profile.slug,
    userId: profile.user_id,
    name: person?.full_name?.trim() || profile.slug,
    slug: profile.slug,
    title: content.title ?? 'SheHealy doctor',
    specialization: content.specialization,
    focusAreas: content.focusAreas,
    experienceYears: profile.years_experience ?? 0,
    languages: profile.languages ?? [],
    consultationModes: profile.consultation_modes ?? [],
    availabilityLabel: firstSlot ? 'Accepting bookings' : 'More slots coming soon',
    nextAvailable: firstSlot ? firstSlot.label : 'No open slots right now',
    city: content.city,
    bio: profile.bio?.trim() || 'No bio available yet.',
    credentials: [
      ...(profile.license_number ? [`License: ${profile.license_number}`] : []),
      ...content.credentials,
    ],
    careStyle: content.careStyle,
    idealFor: content.idealFor,
    sessionOverview: content.sessionOverview,
    slots: mappedSlots,
    feeAmount: profile.fee_amount,
    feeCurrency: profile.fee_currency,
  };
}

export async function listDoctors(): Promise<DoctorRecord[]> {
  const doctorProfiles = await loadDoctorProfiles();
  const [profilesById, slotsByDoctorId] = await Promise.all([
    loadProfiles(doctorProfiles.map((entry) => entry.user_id)),
    loadDoctorSlots(doctorProfiles.map((entry) => entry.user_id)),
  ]);

  return doctorProfiles.map((entry) =>
    buildDoctorRecord(
      entry,
      profilesById.get(entry.user_id),
      slotsByDoctorId.get(entry.user_id) ?? []
    )
  );
}

export async function getDoctorById(doctorId: string): Promise<DoctorRecord | null> {
  const doctors = await listDoctors();
  return doctors.find((doctor) => doctor.slug === doctorId || doctor.userId === doctorId) ?? null;
}

export function getDoctorSlotById(
  doctor: DoctorRecord,
  slotId: string
): DoctorSlotRecord | null {
  return doctor.slots.find((slot) => slot.id === slotId) ?? null;
}

export function formatDoctorMode(mode: DoctorConsultationMode): string {
  return formatModeLabel(mode);
}
