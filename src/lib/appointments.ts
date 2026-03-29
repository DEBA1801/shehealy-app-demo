import { supabaseServer } from '@/lib/supabase-server';
import {
  getDoctorById,
  invalidateDoctorDirectoryCache,
  type DoctorConsultationMode,
} from '@/src/lib/doctors';

export type AppointmentStatus =
  | 'requested'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type AppointmentRecord = {
  id: string;
  patient_user_id: string;
  doctor_user_id: string;
  doctor_slug: string | null;
  doctor_name: string;
  doctor_title: string;
  slot_id: string | null;
  consultation_mode: DoctorConsultationMode;
  starts_at: string;
  ends_at: string | null;
  status: AppointmentStatus;
  booking_notes: string | null;
  booked_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AppointmentDetail = {
  appointment: AppointmentRecord;
  doctor: {
    user_id: string;
    slug: string | null;
    name: string;
    title: string;
    specialization: string | null;
    experience_years: number | null;
    languages: string[];
    consultation_modes: DoctorConsultationMode[];
    city: string | null;
    bio: string | null;
    fee_amount: number | null;
    fee_currency: string | null;
  };
};

type RawAppointmentRecord = {
  id: string;
  patient_user_id: string;
  doctor_user_id: string;
  slot_id: string | null;
  starts_at: string;
  ends_at: string | null;
  mode: DoctorConsultationMode;
  status: AppointmentStatus;
  booking_notes: string | null;
  booked_at: string | null;
  created_at: string;
  updated_at: string;
};

type DoctorProfileLookup = {
  user_id: string;
  slug: string;
  years_experience: number | null;
};

type ProfileLookup = {
  id: string;
  full_name: string | null;
};

type SlotLookup = {
  id: string;
  doctor_user_id: string;
  starts_at: string;
  ends_at: string;
  mode: DoctorConsultationMode;
  status: string | null;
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

async function enrichAppointments(
  rawAppointments: RawAppointmentRecord[]
): Promise<AppointmentRecord[]> {
  const doctorIds = [...new Set(rawAppointments.map((entry) => entry.doctor_user_id))];

  const [doctorProfilesResult, profilesResult] = await Promise.all([
    doctorIds.length > 0
      ? withTimeout(
          (async () =>
            supabaseServer
              .from('doctor_profiles')
              .select('user_id, slug, years_experience')
              .in('user_id', doctorIds))(),
          8000
        )
      : Promise.resolve({ data: [], error: null }),
    doctorIds.length > 0
      ? withTimeout(
          (async () =>
            supabaseServer.from('profiles').select('id, full_name').in('id', doctorIds))(),
          8000
        )
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (doctorProfilesResult.error) {
    throw new Error(doctorProfilesResult.error.message || 'Failed to load doctor profiles.');
  }

  if (profilesResult.error) {
    throw new Error(profilesResult.error.message || 'Failed to load doctor names.');
  }

  const doctorProfileMap = new Map(
    ((doctorProfilesResult.data ?? []) as DoctorProfileLookup[]).map((entry) => [
      entry.user_id,
      entry,
    ])
  );

  const profileMap = new Map(
    ((profilesResult.data ?? []) as ProfileLookup[]).map((entry) => [entry.id, entry])
  );

  return rawAppointments.map<AppointmentRecord>((entry) => {
    const doctorProfile = doctorProfileMap.get(entry.doctor_user_id);
    const profile = profileMap.get(entry.doctor_user_id);

    return {
      id: entry.id,
      patient_user_id: entry.patient_user_id,
      doctor_user_id: entry.doctor_user_id,
      doctor_slug: doctorProfile?.slug ?? null,
      doctor_name: profile?.full_name?.trim() || 'SheHealy doctor',
      doctor_title: doctorProfile?.years_experience
        ? `Verified doctor • ${doctorProfile.years_experience} years`
        : 'Verified doctor',
      slot_id: entry.slot_id,
      consultation_mode: entry.mode,
      starts_at: entry.starts_at,
      ends_at: entry.ends_at,
      status: entry.status,
      booking_notes: entry.booking_notes,
      booked_at: entry.booked_at,
      created_at: entry.created_at,
      updated_at: entry.updated_at,
    };
  });
}

export async function listAppointmentsByUserId(
  userId: string
): Promise<AppointmentRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(
          'id, patient_user_id, doctor_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes, booked_at, created_at, updated_at'
        )
        .eq('patient_user_id', userId)
        .order('starts_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointments.');
  }

  return enrichAppointments((data ?? []) as RawAppointmentRecord[]);
}

export async function getAppointmentById(params: {
  userId: string;
  appointmentId: string;
}): Promise<AppointmentDetail> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(
          'id, patient_user_id, doctor_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes, booked_at, created_at, updated_at'
        )
        .eq('id', params.appointmentId)
        .eq('patient_user_id', params.userId)
        .maybeSingle<RawAppointmentRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the consultation.');
  }

  if (!data) {
    throw new Error('appointment_id was not found.');
  }

  const [appointment] = await enrichAppointments([data]);
  const doctor = await getDoctorById(appointment.doctor_user_id);

  return {
    appointment,
    doctor: {
      user_id: appointment.doctor_user_id,
      slug: doctor?.slug ?? appointment.doctor_slug,
      name: appointment.doctor_name,
      title: doctor?.title ?? appointment.doctor_title,
      specialization: doctor?.specialization ?? null,
      experience_years: doctor?.experienceYears ?? null,
      languages: doctor?.languages ?? [],
      consultation_modes: doctor?.consultationModes ?? [appointment.consultation_mode],
      city: doctor?.city ?? null,
      bio: doctor?.bio ?? null,
      fee_amount: doctor?.feeAmount ?? null,
      fee_currency: doctor?.feeCurrency ?? null,
    },
  };
}

export async function createAppointment(params: {
  userId: string;
  doctorUserId: string;
  slotId: string;
  bookingNotes?: string | null;
}): Promise<AppointmentRecord> {
  const { data: slot, error: slotError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .select('id, doctor_user_id, starts_at, ends_at, mode, status')
        .eq('id', params.slotId)
        .eq('doctor_user_id', params.doctorUserId)
        .maybeSingle<SlotLookup>())(),
    8000
  );

  if (slotError) {
    throw new Error(slotError.message || 'Failed to load the selected slot.');
  }

  if (!slot) {
    throw new Error('slot_id was not found for this doctor.');
  }

  if (slot.status !== 'available') {
    throw new Error('That slot is no longer available.');
  }

  const { data: conflictingPatientBooking, error: conflictingPatientBookingError } =
    await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .select('id')
          .eq('patient_user_id', params.userId)
          .eq('starts_at', slot.starts_at)
          .in('status', ['requested', 'confirmed'])
          .limit(1)
          .maybeSingle<{ id: string }>())(),
      8000
    );

  if (conflictingPatientBookingError) {
    throw new Error(
      conflictingPatientBookingError.message || 'Failed to validate your booking.'
    );
  }

  if (conflictingPatientBooking?.id) {
    throw new Error('You already have a consultation booked for this time.');
  }

  const insertPayload = {
    slot_id: slot.id,
    doctor_user_id: slot.doctor_user_id,
    patient_user_id: params.userId,
    starts_at: slot.starts_at,
    ends_at: slot.ends_at,
    mode: slot.mode,
    status: 'requested' as const,
    booking_notes: params.bookingNotes?.trim() || null,
    booked_at: new Date().toISOString(),
    created_by_user_id: params.userId,
  };

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .insert(insertPayload)
        .select(
          'id, patient_user_id, doctor_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes, booked_at, created_at, updated_at'
        )
        .single<RawAppointmentRecord>())(),
    8000
  );

  if (error) {
    if (error.code === '23505') {
      throw new Error('That slot was just booked. Please choose another one.');
    }

    throw new Error(error.message || 'Failed to create the appointment.');
  }

  invalidateDoctorDirectoryCache();
  const enriched = await enrichAppointments([data]);
  return enriched[0];
}
