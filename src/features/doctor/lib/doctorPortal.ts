import { supabaseServer } from '@/lib/supabase-server';
import { buildAssessmentSummary } from '@/src/shared/lib/assessmentSummary';
import {
  invalidateDoctorDirectoryCache,
  type DoctorConsultationMode,
} from '@/src/shared/lib/doctors';

export type DoctorAvailabilitySlot = {
  id: string;
  starts_at: string;
  ends_at: string;
  mode: DoctorConsultationMode;
  status: 'available' | 'blocked' | 'booked' | 'cancelled';
  location_label: string | null;
  meeting_provider: string | null;
};

export type DoctorAssignedPatient = {
  patient_user_id: string;
  patient_name: string;
  patient_email: string | null;
  latest_appointment: {
    id: string;
    starts_at: string;
    status: string;
    mode: DoctorConsultationMode;
  };
  latest_assessment_summary: string | null;
  latest_assessment_at: string | null;
};

export type DoctorConsultationNote = {
  id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  created_at: string;
  updated_at: string;
};

export type DoctorConsultationDetail = {
  appointment: {
    id: string;
    patient_user_id: string;
    patient_name: string;
    patient_email: string | null;
    starts_at: string;
    ends_at: string | null;
    mode: DoctorConsultationMode;
    status: string;
    booking_notes: string | null;
  };
  latest_assessment_summary: string | null;
  latest_assessment_at: string | null;
  note: DoctorConsultationNote | null;
  notes_available: boolean;
};

export type DoctorDashboardData = {
  availability_count: number;
  assigned_patients_count: number;
  upcoming_consultations_count: number;
  pending_consultations_count: number;
};

type RawSlotRecord = DoctorAvailabilitySlot;

type RawDoctorAppointmentRecord = {
  id: string;
  patient_user_id: string;
  starts_at: string;
  ends_at: string | null;
  mode: DoctorConsultationMode;
  status: string;
  booking_notes: string | null;
};

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

type AuthUserLookup = {
  id: string;
  email: string | null;
};

type AssessmentSessionLookup = {
  id: string;
  patient_user_id: string;
  completed_at: string | null;
  last_activity_at: string | null;
};

type AssessmentAnswerLookup = {
  assessment_session_id: string;
  response_value: {
    question_key?: string;
    input_type?: string;
    value?: string;
    label?: string | null;
  };
  answered_at: string;
};

type ConsultationNoteRecord = {
  id: string;
  appointment_id: string;
  doctor_user_id: string;
  patient_user_id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  created_at: string;
  updated_at: string;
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

function isMissingConsultationNotesTableError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.includes("Could not find the table 'public.doctor_consultation_notes'")
  );
}

async function getProfiles(userIds: string[]): Promise<Map<string, ProfileRecord>> {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer.from('profiles').select('id, full_name').in('id', uniqueUserIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load profile records.');
  }

  return new Map(((data ?? []) as ProfileRecord[]).map((entry) => [entry.id, entry]));
}

async function getUserEmails(userIds: string[]): Promise<Map<string, string | null>> {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const lookups = await Promise.all(
    uniqueUserIds.map(async (userId) => {
      const { data, error } = await withTimeout(
        supabaseServer.auth.admin.getUserById(userId),
        8000
      );

      if (error) {
        throw new Error(error.message || 'Failed to load auth user.');
      }

      return {
        id: userId,
        email: data.user?.email ?? null,
      } satisfies AuthUserLookup;
    })
  );

  return new Map(lookups.map((entry) => [entry.id, entry.email]));
}

async function getLatestAssessmentSummaryByPatientIds(
  patientUserIds: string[]
): Promise<Map<string, { summary: string | null; timestamp: string | null }>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_sessions')
        .select('id, patient_user_id, completed_at, last_activity_at')
        .in('patient_user_id', patientUserIds)
        .order('completed_at', { ascending: false, nullsFirst: false })
        .order('last_activity_at', { ascending: false, nullsFirst: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load assessment sessions.');
  }

  const latestSessionByPatient = new Map<string, AssessmentSessionLookup>();

  for (const entry of (data ?? []) as AssessmentSessionLookup[]) {
    if (!latestSessionByPatient.has(entry.patient_user_id)) {
      latestSessionByPatient.set(entry.patient_user_id, entry);
    }
  }

  const latestSessions = [...latestSessionByPatient.values()];
  const sessionIds = latestSessions.map((entry) => entry.id);

  const { data: answerData, error: answerError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_answers')
        .select('assessment_session_id, response_value, answered_at')
        .in('assessment_session_id', sessionIds)
        .order('answered_at', { ascending: true }))(),
    8000
  );

  if (answerError) {
    throw new Error(answerError.message || 'Failed to load assessment answers.');
  }

  const answersBySessionId = new Map<string, AssessmentAnswerLookup[]>();

  for (const answer of (answerData ?? []) as AssessmentAnswerLookup[]) {
    const current = answersBySessionId.get(answer.assessment_session_id) ?? [];
    current.push(answer);
    answersBySessionId.set(answer.assessment_session_id, current);
  }

  const summaryEntries = [...latestSessionByPatient.entries()].map(([patientUserId, session]) => [
    patientUserId,
    {
      summary:
        (answersBySessionId.get(session.id) ?? []).length > 0
          ? buildAssessmentSummary(answersBySessionId.get(session.id) ?? [], {
              audience: 'doctor',
            })
          : null,
      timestamp: session.completed_at ?? session.last_activity_at ?? null,
    },
  ] as const);

  return new Map(summaryEntries);
}

export async function listDoctorAvailabilitySlots(
  doctorUserId: string
): Promise<DoctorAvailabilitySlot[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .select('id, starts_at, ends_at, mode, status, location_label, meeting_provider')
        .eq('doctor_user_id', doctorUserId)
        .order('starts_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load availability slots.');
  }

  return (data ?? []) as RawSlotRecord[];
}

export async function createDoctorAvailabilitySlot(params: {
  doctorUserId: string;
  startsAt: string;
  endsAt: string;
  mode: DoctorConsultationMode;
  status?: 'available' | 'blocked';
  locationLabel?: string | null;
  meetingProvider?: string | null;
}): Promise<DoctorAvailabilitySlot> {
  const { data: overlappingSlots, error: overlapError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .select('id, status')
        .eq('doctor_user_id', params.doctorUserId)
        .lt('starts_at', params.endsAt)
        .gt('ends_at', params.startsAt))(),
    8000
  );

  if (overlapError) {
    throw new Error(overlapError.message || 'Failed to validate overlapping slots.');
  }

  const bookedOverlap = ((overlappingSlots ?? []) as Array<{ id: string; status: string | null }>)
    .find((slot) => slot.status === 'booked');

  if (bookedOverlap) {
    throw new Error(
      'This time overlaps with a booked consultation and cannot be replaced.'
    );
  }

  const overlappingSlotIds = ((overlappingSlots ?? []) as Array<{ id: string; status: string | null }>)
    .map((slot) => slot.id);

  if (overlappingSlotIds.length > 0) {
    const { error: deleteError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('doctor_availability_slots')
          .delete()
          .in('id', overlappingSlotIds)
          .eq('doctor_user_id', params.doctorUserId))(),
      8000
    );

    if (deleteError) {
      throw new Error(deleteError.message || 'Failed to replace overlapping slots.');
    }
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .insert({
          doctor_user_id: params.doctorUserId,
          starts_at: params.startsAt,
          ends_at: params.endsAt,
          mode: params.mode,
          status: params.status ?? 'available',
          location_label: params.locationLabel?.trim() || 'Online',
          meeting_provider: params.meetingProvider?.trim() || null,
          metadata: {},
        })
        .select('id, starts_at, ends_at, mode, status, location_label, meeting_provider')
        .single<RawSlotRecord>())(),
    8000
  );

  if (error) {
    if (error.code === '23P01') {
      throw new Error(
        'This time overlaps with an existing availability or blocked period that could not be replaced.'
      );
    }

    throw new Error(error.message || 'Failed to create the availability slot.');
  }

  invalidateDoctorDirectoryCache();
  return data;
}

export async function updateDoctorAvailabilitySlot(params: {
  doctorUserId: string;
  slotId: string;
  status: 'available' | 'blocked' | 'cancelled';
}): Promise<DoctorAvailabilitySlot> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .update({ status: params.status })
        .eq('id', params.slotId)
        .eq('doctor_user_id', params.doctorUserId)
        .select('id, starts_at, ends_at, mode, status, location_label, meeting_provider')
        .single<RawSlotRecord>())(),
    8000
  );

  if (error) {
    if (error.code === '23P01') {
      throw new Error(
        'This update would overlap with an existing availability or blocked period.'
      );
    }

    throw new Error(error.message || 'Failed to update the slot.');
  }

  invalidateDoctorDirectoryCache();
  return data;
}

async function listDoctorAppointmentsRaw(
  doctorUserId: string
): Promise<RawDoctorAppointmentRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, patient_user_id, starts_at, ends_at, mode, status, booking_notes')
        .eq('doctor_user_id', doctorUserId)
        .order('starts_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load doctor consultations.');
  }

  return (data ?? []) as RawDoctorAppointmentRecord[];
}

export async function getDoctorDashboardData(
  doctorUserId: string
): Promise<DoctorDashboardData> {
  const [slots, appointments] = await Promise.all([
    listDoctorAvailabilitySlots(doctorUserId),
    listDoctorAppointmentsRaw(doctorUserId),
  ]);

  const now = Date.now();
  const assignedPatients = new Set<string>();
  let upcomingConsultationsCount = 0;
  let pendingConsultationsCount = 0;

  for (const appointment of appointments) {
    assignedPatients.add(appointment.patient_user_id);

    if (appointment.status === 'requested') {
      pendingConsultationsCount += 1;
    }

    if (new Date(appointment.starts_at).getTime() >= now) {
      upcomingConsultationsCount += 1;
    }
  }

  let availableCount = 0;

  for (const slot of slots) {
    if (slot.status === 'available') {
      availableCount += 1;
    }
  }

  return {
    availability_count: availableCount,
    assigned_patients_count: assignedPatients.size,
    upcoming_consultations_count: upcomingConsultationsCount,
    pending_consultations_count: pendingConsultationsCount,
  };
}

export async function listAssignedPatients(
  doctorUserId: string
): Promise<DoctorAssignedPatient[]> {
  const appointments = await listDoctorAppointmentsRaw(doctorUserId);
  const latestAppointmentByPatient = new Map<string, RawDoctorAppointmentRecord>();

  for (const appointment of appointments) {
    if (!latestAppointmentByPatient.has(appointment.patient_user_id)) {
      latestAppointmentByPatient.set(appointment.patient_user_id, appointment);
    }
  }

  const patientIds = [...latestAppointmentByPatient.keys()];
  const [profiles, emails, summaries] = await Promise.all([
    getProfiles(patientIds),
    getUserEmails(patientIds),
    getLatestAssessmentSummaryByPatientIds(patientIds),
  ]);

  return patientIds.map((patientUserId) => {
    const latestAppointment = latestAppointmentByPatient.get(patientUserId);
    const profile = profiles.get(patientUserId);
    const summary = summaries.get(patientUserId);

    if (!latestAppointment) {
      throw new Error('Missing appointment while building assigned patients.');
    }

    return {
      patient_user_id: patientUserId,
      patient_name: profile?.full_name?.trim() || 'SheHealy patient',
      patient_email: emails.get(patientUserId) ?? null,
      latest_appointment: {
        id: latestAppointment.id,
        starts_at: latestAppointment.starts_at,
        status: latestAppointment.status,
        mode: latestAppointment.mode,
      },
      latest_assessment_summary: summary?.summary ?? null,
      latest_assessment_at: summary?.timestamp ?? null,
    };
  });
}

async function getConsultationNoteByAppointmentId(
  appointmentId: string
): Promise<ConsultationNoteRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_consultation_notes')
        .select(
          'id, appointment_id, doctor_user_id, patient_user_id, note_text, prescription_text, follow_up_plan, created_at, updated_at'
        )
        .eq('appointment_id', appointmentId)
        .maybeSingle<ConsultationNoteRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load consultation notes.');
  }

  return data ?? null;
}

export async function getDoctorConsultationDetail(params: {
  doctorUserId: string;
  appointmentId: string;
}): Promise<DoctorConsultationDetail> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, patient_user_id, starts_at, ends_at, mode, status, booking_notes')
        .eq('id', params.appointmentId)
        .eq('doctor_user_id', params.doctorUserId)
        .maybeSingle<RawDoctorAppointmentRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the consultation.');
  }

  if (!data) {
    throw new Error('appointment_id was not found.');
  }

  const [profiles, emails, summaries, noteResult] = await Promise.all([
    getProfiles([data.patient_user_id]),
    getUserEmails([data.patient_user_id]),
    getLatestAssessmentSummaryByPatientIds([data.patient_user_id]),
    (async () => {
      try {
        return {
          notesAvailable: true,
          note: await getConsultationNoteByAppointmentId(data.id),
        };
      } catch (error) {
        if (isMissingConsultationNotesTableError(error)) {
          return {
            notesAvailable: false,
            note: null,
          };
        }

        throw error;
      }
    })(),
  ]);

  const profile = profiles.get(data.patient_user_id);
  const summary = summaries.get(data.patient_user_id);

  return {
    appointment: {
      id: data.id,
      patient_user_id: data.patient_user_id,
      patient_name: profile?.full_name?.trim() || 'SheHealy patient',
      patient_email: emails.get(data.patient_user_id) ?? null,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      mode: data.mode,
      status: data.status,
      booking_notes: data.booking_notes,
    },
    latest_assessment_summary: summary?.summary ?? null,
    latest_assessment_at: summary?.timestamp ?? null,
    notes_available: noteResult.notesAvailable,
    note: noteResult.note
      ? {
          id: noteResult.note.id,
          note_text: noteResult.note.note_text,
          prescription_text: noteResult.note.prescription_text,
          follow_up_plan: noteResult.note.follow_up_plan,
          created_at: noteResult.note.created_at,
          updated_at: noteResult.note.updated_at,
        }
      : null,
  };
}

export async function saveDoctorConsultationDetail(params: {
  doctorUserId: string;
  appointmentId: string;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  noteText?: string | null;
  prescriptionText?: string | null;
  followUpPlan?: string | null;
}): Promise<DoctorConsultationDetail> {
  const appointment = await getDoctorConsultationDetail({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });
  const hasNoteContent = Boolean(
    params.noteText?.trim() ||
      params.prescriptionText?.trim() ||
      params.followUpPlan?.trim()
  );

  const { error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .update({ status: params.status })
        .eq('id', params.appointmentId)
        .eq('doctor_user_id', params.doctorUserId))(),
    8000
  );

  if (appointmentError) {
    throw new Error(appointmentError.message || 'Failed to update the consultation.');
  }

  if (appointment.notes_available) {
    const { error: noteError } = await withTimeout(
      (async () =>
        supabaseServer.from('doctor_consultation_notes').upsert(
          {
            appointment_id: params.appointmentId,
            doctor_user_id: params.doctorUserId,
            patient_user_id: appointment.appointment.patient_user_id,
            note_text: params.noteText?.trim() || null,
            prescription_text: params.prescriptionText?.trim() || null,
            follow_up_plan: params.followUpPlan?.trim() || null,
          },
          {
            onConflict: 'appointment_id',
          }
        ))(),
      8000
    );

    if (noteError) {
      throw new Error(noteError.message || 'Failed to save the consultation note.');
    }
  } else if (hasNoteContent) {
    throw new Error(
      'Consultation notes are not available yet because the notes table has not been created in Supabase.'
    );
  }

  const updatedDetail = await getDoctorConsultationDetail({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });

  return appointment.notes_available
    ? updatedDetail
    : {
        ...updatedDetail,
        notes_available: false,
        note: null,
      };
}

export async function listDoctorsForAdmin(): Promise<
  Array<{
    user_id: string;
    full_name: string;
    slug: string;
    license_number: string;
    years_experience: number;
    verification_status: 'pending' | 'verified' | 'rejected';
    is_accepting_patients: boolean;
    terminated: boolean;
    fee_amount: number | null;
    fee_currency: string | null;
  }>
> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .select(
          'user_id, slug, license_number, years_experience, verification_status, is_accepting_patients, fee_amount, fee_currency'
        )
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load doctors for admin review.');
  }

  const doctorProfiles = (data ?? []) as Array<{
    user_id: string;
    slug: string;
    license_number: string;
    years_experience: number;
    verification_status: 'pending' | 'verified' | 'rejected';
    is_accepting_patients: boolean;
    fee_amount: number | null;
    fee_currency: string | null;
  }>;

  const profiles = await getProfiles(doctorProfiles.map((entry) => entry.user_id));

  return doctorProfiles.map((entry) => ({
    ...entry,
    full_name: profiles.get(entry.user_id)?.full_name?.trim() || 'Doctor',
    terminated: !entry.is_accepting_patients,
  }));
}

export async function updateDoctorVerificationStatus(params: {
  doctorUserId: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .update({
          verification_status: params.verificationStatus,
          verified_at:
            params.verificationStatus === 'verified' ? new Date().toISOString() : null,
        })
        .eq('user_id', params.doctorUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update doctor verification.');
  }

  invalidateDoctorDirectoryCache();
}

export async function terminateDoctorProfile(params: {
  doctorUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .update({
          is_accepting_patients: false,
        })
        .eq('user_id', params.doctorUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to terminate doctor access.');
  }

  invalidateDoctorDirectoryCache();
}

export async function restoreDoctorProfile(params: {
  doctorUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .update({
          is_accepting_patients: true,
        })
        .eq('user_id', params.doctorUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to re-enable doctor access.');
  }

  invalidateDoctorDirectoryCache();
}
