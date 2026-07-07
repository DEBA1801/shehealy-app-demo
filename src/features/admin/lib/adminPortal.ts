import { revalidateTag } from 'next/cache';

import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { invalidateHealerWorkspaceCache } from '@/src/features/healer/lib/healerWorkspaceCache';
import { parseHealerEducation } from '@/src/features/healer/lib/healerAuth';
import type { HealerConsultationMode, HealerEducationEntry } from '@/src/shared/lib/healers';
import { invalidateHealerDirectoryCache } from '@/src/shared/lib/healers';
import {
  formatHealerDisplayName,
  normalizeHealerSalutation,
  type HealerSalutation,
} from '@/src/shared/lib/healerName';
import { normalizeHealerSpecialization } from '@/src/shared/lib/healerSpecialization';
import { getHealerRecurringAvailabilityRule } from '@/src/shared/lib/healerRecurringAvailability';
import {
  queueHealerReviewOutcomeNotification,
} from '@/src/shared/lib/notifications';
import { getUserDirectoryEntries } from '@/src/shared/lib/userDirectory';
import type {
  AdminActionLogRecord,
  AdminHealerDetail,
  AdminHealerListItem,
  AdminHealerPerformanceSummary,
  AdminHealerReadiness,
  AdminHealerRecord,
  AdminHealerView,
  AdminEntityType,
  AdminNoteRecord,
} from '@/src/features/admin/lib/adminHealers';
import { formatAdminHealerMissingFieldLabel } from '@/src/features/admin/lib/adminHealers';

const ADMIN_WORKSPACE_CACHE_TAG = 'admin-workspace';

type RawHealerProfile = {
  user_id: string;
  slug: string | null;
  photo_path: string | null;
  salutation: HealerSalutation | null;
  specialization: string | null;
  license_number: string | null;
  years_experience: number | null;
  bio: string | null;
  languages: string[] | null;
  education: HealerEducationEntry[] | null;
  consultation_modes: HealerConsultationMode[] | null;
  verification_status: 'pending' | 'verified' | 'rejected';
  verified_at: string | null;
  is_accepting_healies: boolean | null;
  fee_amount: number | null;
  fee_currency: string | null;
  admin_review_reason: string | null;
  admin_reviewed_by: string | null;
  admin_reviewed_at: string | null;
};

type RawHealerSpecializationAssignment = {
  healer_user_id: string;
  is_primary: boolean | null;
  specialization:
    | {
        id: number;
        name: string;
        code: string | null;
        is_active: boolean | null;
      }
    | Array<{
        id: number;
        name: string;
        code: string | null;
        is_active: boolean | null;
      }>
    | null;
};

type RawAvailabilitySlot = {
  id: string;
  healer_user_id: string;
  starts_at: string;
  ends_at: string;
  mode: HealerConsultationMode;
  status: string | null;
  location_label: string | null;
};

type AppointmentStatus =
  | 'requested'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show'
  | string;

type RawAppointment = {
  id: string;
  healie_user_id: string;
  healer_user_id: string;
  status: AppointmentStatus;
};

type RawConsultationNote = {
  appointment_id: string;
  healer_user_id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
};

type RawFollowUpTask = {
  id: string;
  healer_user_id: string;
  due_at: string;
  status: 'open' | 'completed' | 'cancelled';
};

type RawAdminNote = {
  id: string;
  admin_user_id: string;
  entity_type: AdminEntityType;
  entity_id: string;
  note_text: string;
  created_at: string;
  updated_at: string;
};

type RawAdminActionLog = {
  id: string;
  admin_user_id: string;
  action_type: string;
  entity_type: AdminEntityType;
  entity_id: string;
  target_user_id: string | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

function buildHealerSlug(healerUserId: string, slug: string | null): string {
  const trimmedSlug = slug?.trim();
  return trimmedSlug && trimmedSlug.length > 0
    ? trimmedSlug
    : `healer-${healerUserId.slice(0, 6)}`;
}

function isPastDue(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp <= Date.now();
}

function hasStructuredConsultationNote(
  note: RawConsultationNote | null | undefined
): boolean {
  return Boolean(
    note &&
      (note.note_text?.trim() ||
        note.prescription_text?.trim() ||
        note.follow_up_plan?.trim())
  );
}

function deriveHealerReadiness(
  healer: RawHealerProfile,
  specializationNames: string[],
  hasAvailability: boolean
): AdminHealerReadiness {
  const missingFields: string[] = [];

  if (!healer.photo_path) {
    missingFields.push('Photo');
  }

  if (!healer.bio?.trim()) {
    missingFields.push('Bio');
  }

  if (normalizeHealerSalutation(healer.salutation) === 'Dr' && !healer.license_number?.trim()) {
    missingFields.push('License/RCI Number');
  }

  if (!healer.specialization?.trim()) {
    missingFields.push('Specialization');
  }

  if (!healer.fee_amount || !healer.fee_currency) {
    missingFields.push('Fee');
  }

  if ((healer.languages ?? []).length === 0) {
    missingFields.push('Languages');
  }

  if ((healer.education ?? []).length === 0) {
    missingFields.push('Education');
  }

  if ((healer.consultation_modes ?? []).length === 0) {
    missingFields.push('Consultation modes');
  }

  if (specializationNames.length === 0) {
    missingFields.push('Expertise');
  }

  if (!hasAvailability) {
    missingFields.push('Availability');
  }

  const mandatoryFields = missingFields.filter(
    (field) => field !== 'Photo' && field !== 'Bio'
  );

  return {
    ready_for_directory: mandatoryFields.length === 0,
    missing_fields: missingFields,
  };
}

function buildEmptyHealerPerformanceSummary(): AdminHealerPerformanceSummary {
  return {
    assigned_healies_count: 0,
    available_slots_count: 0,
    requested_appointments_count: 0,
    confirmed_appointments_count: 0,
    completed_appointments_count: 0,
    cancelled_appointments_count: 0,
    no_show_appointments_count: 0,
    notes_missing_count: 0,
    overdue_follow_ups_count: 0,
  };
}

function normalizeHealerRecord(params: {
  profile: RawHealerProfile;
  fullName: string;
  email?: string | null;
  specializationNames: string[];
  performance?: AdminHealerPerformanceSummary;
  hasAvailability?: boolean;
}): AdminHealerRecord {
  const { profile, fullName, specializationNames, hasAvailability = false } = params;
  const performance =
    params.performance ?? buildEmptyHealerPerformanceSummary();
  const readiness = deriveHealerReadiness(profile, specializationNames, hasAvailability);

  return {
    user_id: profile.user_id,
    full_name: fullName,
    email: params.email ?? null,
    slug: buildHealerSlug(profile.user_id, profile.slug),
    photo_path: profile.photo_path,
    salutation: normalizeHealerSalutation(profile.salutation),
    specialization: normalizeHealerSpecialization(profile.specialization),
    license_number: profile.license_number?.trim() || 'Not provided',
    years_experience: profile.years_experience ?? 0,
    bio: profile.bio?.trim() || '',
    languages: profile.languages ?? [],
    education: parseHealerEducation(profile.education),
    consultation_modes: profile.consultation_modes ?? [],
    verification_status: profile.verification_status,
    verified_at: profile.verified_at,
    is_accepting_healies: profile.is_accepting_healies ?? false,
    terminated: !(profile.is_accepting_healies ?? false),
    fee_amount: profile.fee_amount,
    fee_currency: profile.fee_currency,
    admin_review_reason: profile.admin_review_reason,
    admin_reviewed_by: profile.admin_reviewed_by,
    admin_reviewed_at: profile.admin_reviewed_at,
    specialization_names: specializationNames,
    readiness,
    performance,
  };
}

function toAdminHealerListItem(params: {
  profile: RawHealerProfile;
  fullName: string;
  specializationNames: string[];
  performance?: AdminHealerPerformanceSummary;
  hasAvailability?: boolean;
}): AdminHealerListItem {
  const healer = normalizeHealerRecord(params);

  return {
    user_id: healer.user_id,
    full_name: healer.full_name,
    slug: healer.slug,
    photo_path: healer.photo_path,
    salutation: healer.salutation,
    specialization: healer.specialization,
    license_number: healer.license_number,
    verification_status: healer.verification_status,
    is_accepting_healies: healer.is_accepting_healies,
    terminated: healer.terminated,
    admin_review_reason: healer.admin_review_reason,
    specialization_names: healer.specialization_names,
    readiness: healer.readiness,
    notes_missing_count: healer.performance.notes_missing_count,
    overdue_follow_ups_count: healer.performance.overdue_follow_ups_count,
    fee_amount: healer.fee_amount,
    fee_currency: healer.fee_currency,
  };
}

async function getUserLookups(userIds: string[]) {
  return getUserDirectoryEntries(userIds.filter(Boolean));
}

export async function listAdminNotes(params: {
  entityType: AdminEntityType;
  entityId: string;
}): Promise<AdminNoteRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_notes')
        .select(
          'id, admin_user_id, entity_type, entity_id, note_text, created_at, updated_at'
        )
        .eq('entity_type', params.entityType)
        .eq('entity_id', params.entityId)
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load admin notes.');
  }

  const rows = (data ?? []) as RawAdminNote[];
  const authors = await getUserLookups(rows.map((entry) => entry.admin_user_id));

  return rows.map((entry) => ({
    id: entry.id,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    note_text: entry.note_text,
    created_at: entry.created_at,
    updated_at: entry.updated_at,
    author: authors.get(entry.admin_user_id) ?? {
      id: entry.admin_user_id,
      email: null,
      full_name: null,
    },
  }));
}

export async function logAdminAction(params: {
  adminUserId: string;
  actionType: string;
  entityType: AdminEntityType;
  entityId: string;
  targetUserId?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('admin_action_logs').insert({
        admin_user_id: params.adminUserId,
        action_type: params.actionType,
        entity_type: params.entityType,
        entity_id: params.entityId,
        target_user_id: params.targetUserId ?? null,
        reason: params.reason ?? null,
        metadata: params.metadata ?? null,
      }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to write the admin audit log.');
  }

  invalidateAdminWorkspaceCache();
}

export async function listAdminActions(params: {
  entityType: AdminEntityType;
  entityId: string;
}): Promise<AdminActionLogRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_action_logs')
        .select(
          'id, admin_user_id, action_type, entity_type, entity_id, target_user_id, reason, metadata, created_at'
        )
        .eq('entity_type', params.entityType)
        .eq('entity_id', params.entityId)
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load admin action logs.');
  }

  const rows = (data ?? []) as RawAdminActionLog[];
  const actors = await getUserLookups(rows.map((entry) => entry.admin_user_id));

  return rows.map((entry) => ({
    id: entry.id,
    action_type: entry.action_type,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    target_user_id: entry.target_user_id,
    reason: entry.reason,
    metadata: entry.metadata ?? null,
    created_at: entry.created_at,
    actor: actors.get(entry.admin_user_id) ?? {
      id: entry.admin_user_id,
      email: null,
      full_name: null,
    },
  }));
}

export async function createAdminNote(params: {
  adminUserId: string;
  entityType: AdminEntityType;
  entityId: string;
  noteText: string;
}): Promise<AdminNoteRecord> {
  const trimmedNote = params.noteText.trim();

  if (!trimmedNote) {
    throw new Error('note_text is required.');
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_notes')
        .insert({
          admin_user_id: params.adminUserId,
          entity_type: params.entityType,
          entity_id: params.entityId,
          note_text: trimmedNote,
        })
        .select(
          'id, admin_user_id, entity_type, entity_id, note_text, created_at, updated_at'
        )
        .single<RawAdminNote>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to save the admin note.');
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'note_added',
    entityType: params.entityType,
    entityId: params.entityId,
    reason: trimmedNote,
  });

  const authors = await getUserLookups([params.adminUserId]);

  return {
    id: data.id,
    entity_type: data.entity_type,
    entity_id: data.entity_id,
    note_text: data.note_text,
    created_at: data.created_at,
    updated_at: data.updated_at,
    author: authors.get(params.adminUserId) ?? {
      id: params.adminUserId,
      email: null,
      full_name: null,
    },
  };
}

async function upsertHealerReviewCase(params: {
  adminUserId: string;
  healerUserId: string;
  status: 'open' | 'resolved';
  priority: 'medium' | 'high';
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_cases')
        .upsert(
          {
            case_type: 'healer_review',
            subject_type: 'healer',
            subject_id: params.healerUserId,
            entity_type: 'healer',
            entity_id: params.healerUserId,
            queue_type: 'healer_review',
            status: params.status,
            priority: params.priority,
            resolved_at:
              params.status === 'resolved' ? new Date().toISOString() : null,
            assigned_admin_user_id: params.adminUserId,
          },
          {
            onConflict: 'queue_type,entity_type,entity_id',
          }
        ))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update the healer review case.');
  }

  invalidateAdminWorkspaceCache();
}

async function getHealerProfiles(params?: {
  healerUserIds?: string[];
  status?: Exclude<AdminHealerView, 'all'>;
  page?: number;
  limit?: number;
}): Promise<RawHealerProfile[]> {
  const uniqueHealerUserIds = [
    ...new Set((params?.healerUserIds ?? []).filter(Boolean)),
  ];
  const offset =
    params?.page && params?.limit
      ? Math.max(0, (params.page - 1) * params.limit)
      : null;
  const rangeEnd =
    offset !== null && params?.limit
      ? offset + Math.max(params.limit - 1, 0)
      : null;

  let query = supabaseServer
    .from('healer_profiles')
    .select(
      'user_id, slug, photo_path, salutation, specialization, license_number, years_experience, bio, languages, education, consultation_modes, verification_status, verified_at, is_accepting_healies, fee_amount, fee_currency, admin_review_reason, admin_reviewed_by, admin_reviewed_at'
    )
    .order('created_at', { ascending: false });

  if (uniqueHealerUserIds.length > 0) {
    query = query.in('user_id', uniqueHealerUserIds);
  }

  if (params?.status === 'terminated') {
    query = query.eq('is_accepting_healies', false);
  } else if (params?.status) {
    query = query
      .eq('is_accepting_healies', true)
      .eq('verification_status', params.status);
  }

  if (offset !== null && rangeEnd !== null) {
    query = query.range(offset, rangeEnd);
  }

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to load healer profiles.');
  }

  return (data ?? []) as RawHealerProfile[];
}

async function getAdminHealerSummaryCounts(): Promise<
  Record<AdminHealerView, number>
> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .select('verification_status, is_accepting_healies'))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load admin healer counts.');
  }

  const summary: Record<AdminHealerView, number> = {
    all: 0,
    pending: 0,
    verified: 0,
    rejected: 0,
    terminated: 0,
  };

  for (const entry of (data ?? []) as Array<{
    verification_status: 'pending' | 'verified' | 'rejected';
    is_accepting_healies: boolean | null;
  }>) {
    if (!entry.is_accepting_healies) {
      summary.terminated += 1;
      continue;
    }

    summary[entry.verification_status] += 1;
  }

  summary.all =
    summary.pending + summary.verified + summary.rejected + summary.terminated;

  return summary;
}

async function getHealerSpecializationNames(
  healerUserIds: string[]
): Promise<Map<string, string[]>> {
  const uniqueHealerUserIds = [...new Set(healerUserIds.filter(Boolean))];

  if (uniqueHealerUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_specialization_assignments')
        .select(
          'healer_user_id, is_primary, specialization:medical_specializations(id, name, code, is_active)'
        )
        .in('healer_user_id', uniqueHealerUserIds)
        .order('is_primary', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load healer specializations.');
  }

  const result = new Map<string, string[]>();

  for (const assignment of (data ?? []) as RawHealerSpecializationAssignment[]) {
    const specialization = Array.isArray(assignment.specialization)
      ? (assignment.specialization[0] ?? null)
      : assignment.specialization;

    if (!specialization || specialization.is_active === false) {
      continue;
    }

    const current = result.get(assignment.healer_user_id) ?? [];
    current.push(specialization.name);
    result.set(assignment.healer_user_id, current);
  }

  return result;
}

async function getFutureAvailabilitySlots(
  healerUserIds: string[],
  limitPerHealer?: number
): Promise<Map<string, RawAvailabilitySlot[]>> {
  const uniqueHealerUserIds = [...new Set(healerUserIds.filter(Boolean))];

  if (uniqueHealerUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .select(
          'id, healer_user_id, starts_at, ends_at, mode, status, location_label'
        )
        .in('healer_user_id', uniqueHealerUserIds)
        .eq('status', 'available')
        .gte('starts_at', new Date().toISOString())
        .order('starts_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load future healer slots.');
  }

  const result = new Map<string, RawAvailabilitySlot[]>();

  for (const slot of (data ?? []) as RawAvailabilitySlot[]) {
    const current = result.get(slot.healer_user_id) ?? [];

    if (!limitPerHealer || current.length < limitPerHealer) {
      current.push(slot);
      result.set(slot.healer_user_id, current);
    }
  }

  return result;
}

async function getAllAppointments(
  healerUserIds?: string[]
): Promise<RawAppointment[]> {
  const uniqueHealerUserIds = [...new Set((healerUserIds ?? []).filter(Boolean))];
  let query = supabaseServer
    .from('appointments')
    .select('id, healie_user_id, healer_user_id:healer_user_id, status')
    .order('starts_at', { ascending: false });

  if (uniqueHealerUserIds.length > 0) {
    query = query.in('healer_user_id', uniqueHealerUserIds);
  }

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to load appointments.');
  }

  return (data ?? []) as RawAppointment[];
}

async function getConsultationNotes(
  healerUserIds?: string[]
): Promise<Map<string, RawConsultationNote>> {
  const uniqueHealerUserIds = [...new Set((healerUserIds ?? []).filter(Boolean))];
  let query = supabaseServer
    .from('healer_consultation_notes')
    .select(
      'appointment_id, healer_user_id, note_text, prescription_text, follow_up_plan'
    );

  if (uniqueHealerUserIds.length > 0) {
    query = query.in('healer_user_id', uniqueHealerUserIds);
  }

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to load consultation notes.');
  }

  return new Map(
    ((data ?? []) as RawConsultationNote[]).map((entry) => [
      entry.appointment_id,
      entry,
    ])
  );
}

async function getFollowUpTasks(healerUserIds?: string[]): Promise<RawFollowUpTask[]> {
  const uniqueHealerUserIds = [...new Set((healerUserIds ?? []).filter(Boolean))];
  let query = supabaseServer
    .from('healer_follow_up_tasks')
    .select('id, healer_user_id, due_at, status')
    .order('updated_at', { ascending: false });

  if (uniqueHealerUserIds.length > 0) {
    query = query.in('healer_user_id', uniqueHealerUserIds);
  }

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to load follow-up tasks.');
  }

  return (data ?? []) as RawFollowUpTask[];
}

async function buildHealerPerformanceMap(
  healerUserIds: string[]
): Promise<Map<string, AdminHealerPerformanceSummary>> {
  const uniqueHealerUserIds = [...new Set(healerUserIds.filter(Boolean))];

  if (uniqueHealerUserIds.length === 0) {
    return new Map();
  }

  const [appointments, notesByAppointmentId, followUpTasks, availabilitySlots] =
    await Promise.all([
      getAllAppointments(uniqueHealerUserIds),
      getConsultationNotes(uniqueHealerUserIds),
      getFollowUpTasks(uniqueHealerUserIds),
      getFutureAvailabilitySlots(uniqueHealerUserIds),
    ]);

  const performanceMap = new Map<string, AdminHealerPerformanceSummary>();
  const uniqueHealiesByHealer = new Map<string, Set<string>>();

  for (const healerUserId of uniqueHealerUserIds) {
    performanceMap.set(healerUserId, {
      ...buildEmptyHealerPerformanceSummary(),
      available_slots_count: availabilitySlots.get(healerUserId)?.length ?? 0,
    });
  }

  for (const appointment of appointments) {
    const summary = performanceMap.get(appointment.healer_user_id);

    if (!summary) {
      continue;
    }

    const healieSet =
      uniqueHealiesByHealer.get(appointment.healer_user_id) ?? new Set<string>();
    healieSet.add(appointment.healie_user_id);
    uniqueHealiesByHealer.set(appointment.healer_user_id, healieSet);

    switch (appointment.status) {
      case 'requested':
        summary.requested_appointments_count += 1;
        break;
      case 'confirmed':
        summary.confirmed_appointments_count += 1;
        break;
      case 'completed':
        summary.completed_appointments_count += 1;
        if (
          !hasStructuredConsultationNote(notesByAppointmentId.get(appointment.id))
        ) {
          summary.notes_missing_count += 1;
        }
        break;
      case 'cancelled':
        summary.cancelled_appointments_count += 1;
        break;
      case 'no_show':
        summary.no_show_appointments_count += 1;
        break;
      default:
        break;
    }
  }

  for (const task of followUpTasks) {
    const summary = performanceMap.get(task.healer_user_id);

    if (!summary) {
      continue;
    }

    if (task.status === 'open' && isPastDue(task.due_at)) {
      summary.overdue_follow_ups_count += 1;
    }
  }

  for (const [healerUserId, summary] of performanceMap.entries()) {
    summary.assigned_healies_count =
      uniqueHealiesByHealer.get(healerUserId)?.size ?? 0;
  }

  return performanceMap;
}

async function buildAdminHealerRecords(
  healerProfiles: RawHealerProfile[]
): Promise<AdminHealerRecord[]> {
  const healerUserIds = healerProfiles.map((entry) => entry.user_id);
  const [profiles, specializationsByHealer, performanceMap, availabilityRules] = await Promise.all([
    getUserLookups(healerUserIds),
    getHealerSpecializationNames(healerUserIds),
    buildHealerPerformanceMap(healerUserIds),
    healerUserIds.length > 0
      ? supabaseServer
          .from('healer_recurring_availability_rules')
          .select('healer_user_id')
          .in('healer_user_id', healerUserIds)
      : Promise.resolve({ data: null, error: null }),
  ]);
  const healersWithAvailability = new Set(
    (availabilityRules?.data ?? []).map((entry) => entry.healer_user_id)
  );

  return healerProfiles.map((entry) =>
    normalizeHealerRecord({
      profile: entry,
      fullName: formatHealerDisplayName(
        profiles.get(entry.user_id)?.full_name,
        'Healer',
        entry.salutation,
      ),
      email: profiles.get(entry.user_id)?.email ?? null,
      specializationNames: specializationsByHealer.get(entry.user_id) ?? [],
      performance: performanceMap.get(entry.user_id),
      hasAvailability: healersWithAvailability.has(entry.user_id),
    })
  );
}

async function buildAdminHealerListItems(
  healerProfiles: RawHealerProfile[]
): Promise<AdminHealerListItem[]> {
  const healerUserIds = healerProfiles.map((entry) => entry.user_id);
  const [profiles, specializationsByHealer, performanceMap, availabilityRules] = await Promise.all([
    getUserLookups(healerUserIds),
    getHealerSpecializationNames(healerUserIds),
    buildHealerPerformanceMap(healerUserIds),
    healerUserIds.length > 0
      ? supabaseServer
          .from('healer_recurring_availability_rules')
          .select('healer_user_id')
          .in('healer_user_id', healerUserIds)
      : Promise.resolve({ data: null, error: null }),
  ]);
  const healersWithAvailability = new Set(
    (availabilityRules?.data ?? []).map((entry) => entry.healer_user_id)
  );

  return healerProfiles.map((entry) =>
    toAdminHealerListItem({
      profile: entry,
      fullName: formatHealerDisplayName(
        profiles.get(entry.user_id)?.full_name,
        'Healer',
        entry.salutation,
      ),
      specializationNames: specializationsByHealer.get(entry.user_id) ?? [],
      performance: performanceMap.get(entry.user_id),
      hasAvailability: healersWithAvailability.has(entry.user_id),
    })
  );
}

export async function listAdminHealerList(params: {
  status: AdminHealerView;
  search: string;
  page: number;
  limit: number;
}): Promise<{
  items: AdminHealerListItem[];
  summary: Record<AdminHealerView, number>;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  status: AdminHealerView;
  search: string;
}> {
  const normalizedSearch = params.search.trim().toLowerCase();
  const currentPage = Math.max(1, params.page);
  const currentLimit = Math.max(1, Math.min(params.limit, 50));
  const summary = await getAdminHealerSummaryCounts();

  if (!normalizedSearch) {
    const healerProfiles = await getHealerProfiles({
      status: params.status === 'all' ? undefined : params.status,
      page: currentPage,
      limit: currentLimit,
    });
    const items = await buildAdminHealerListItems(healerProfiles);
    const total = params.status === 'all' ? summary.all : summary[params.status];

    return {
      items,
      summary,
      page: currentPage,
      limit: currentLimit,
      total,
      has_more: currentPage * currentLimit < total,
      status: params.status,
      search: '',
    };
  }

  const healerProfiles = await getHealerProfiles({
    status: params.status === 'all' ? undefined : params.status,
  });
  const healerUserIds = healerProfiles.map((entry) => entry.user_id);
  const profiles = await getUserLookups(healerUserIds);

  const matchingProfiles = healerProfiles.filter((entry) =>
    [
      profiles.get(entry.user_id)?.full_name ?? '',
      entry.license_number ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedSearch)
  );

  const total = matchingProfiles.length;
  const pagedProfiles = matchingProfiles.slice(
    (currentPage - 1) * currentLimit,
    currentPage * currentLimit
  );
  const items = await buildAdminHealerListItems(pagedProfiles);

  return {
    items,
    summary,
    page: currentPage,
    limit: currentLimit,
    total,
    has_more: currentPage * currentLimit < total,
    status: params.status,
    search: params.search.trim(),
  };
}

export async function getAdminHealerDetail(
  healerUserId: string
): Promise<AdminHealerDetail> {
  const [healerProfiles, slotsByHealer, recurringAvailability, notes, recentActions] = await Promise.all([
    getHealerProfiles({ healerUserIds: [healerUserId] }),
    getFutureAvailabilitySlots([healerUserId], 6),
    getHealerRecurringAvailabilityRule(healerUserId),
    listAdminNotes({ entityType: 'healer', entityId: healerUserId }),
    listAdminActions({ entityType: 'healer', entityId: healerUserId }),
  ]);

  if (healerProfiles.length === 0) {
    throw new Error('healer_user_id was not found.');
  }

  const [healer] = await buildAdminHealerRecords(healerProfiles);

  return {
    healer,
    available_slots: (slotsByHealer.get(healerUserId) ?? []).map((slot) => ({
      id: slot.id,
      starts_at: slot.starts_at,
      ends_at: slot.ends_at,
      mode: slot.mode,
      location_label: slot.location_label,
    })),
    recurring_availability: recurringAvailability
      ? {
          weekdays: recurringAvailability.weekdays,
          start_time: recurringAvailability.start_time,
          end_time: recurringAvailability.end_time,
          timezone: recurringAvailability.timezone,
          mode: recurringAvailability.mode,
          location_label: recurringAvailability.location_label,
        }
      : null,
    notes,
    recent_actions: recentActions.slice(0, 12),
  };
}

async function updateHealerVerificationStatus(params: {
  healerUserId: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .update({
          verification_status: params.verificationStatus,
          verified_at:
            params.verificationStatus === 'verified'
              ? new Date().toISOString()
              : null,
        })
        .eq('user_id', params.healerUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update healer verification.');
  }
}

async function terminateHealerProfile(params: {
  healerUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .update({
          is_accepting_healies: false,
        })
        .eq('user_id', params.healerUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to terminate healer access.');
  }
}

async function restoreHealerProfile(params: {
  healerUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .update({
          is_accepting_healies: true,
        })
        .eq('user_id', params.healerUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to re-enable healer access.');
  }
}

async function ensureHealerReadyForDirectory(healerUserId: string): Promise<void> {
  const [healerProfiles, specializationsByHealer, recurringAvailability] = await Promise.all([
    getHealerProfiles({ healerUserIds: [healerUserId] }),
    getHealerSpecializationNames([healerUserId]),
    getHealerRecurringAvailabilityRule(healerUserId),
  ]);
  const healerProfile = healerProfiles[0];

  if (!healerProfile) {
    throw new Error('healer_user_id was not found.');
  }

  const readiness = deriveHealerReadiness(
    healerProfile,
    specializationsByHealer.get(healerUserId) ?? [],
    Boolean(recurringAvailability)
  );

  if (!readiness.ready_for_directory) {
    throw new Error(
      `Healer profile is incomplete: ${readiness.missing_fields.join(', ')}.`
    );
  }
}

function buildHealerProfileReminderReason(readiness: AdminHealerReadiness): string {
  if (readiness.missing_fields.length === 0) {
    return 'Please review your healer profile details and update any incomplete information.';
  }

  const missingDetails = readiness.missing_fields
    .map(formatAdminHealerMissingFieldLabel)
    .join(', ');

  return `Your profile is still incomplete. Please update these details: ${missingDetails}.`;
}

function invalidateHealerAdminViews(healerUserId: string): void {
  invalidateHealerDirectoryCache();
  invalidateHealerWorkspaceCache(healerUserId);
  invalidateAdminWorkspaceCache();
}

export async function mutateAdminHealer(params: {
  adminUserId: string;
  healerUserId: string;
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  action?: 'terminate' | 'restore' | 'send_reminder';
  reason?: string | null;
}): Promise<void> {
  const normalizedReason = params.reason?.trim() ?? null;
  const [healerLookups, healerProfilesForName] = await Promise.all([
    getUserLookups([params.healerUserId]),
    getHealerProfiles({ healerUserIds: [params.healerUserId] }),
  ]);
  const healerName = formatHealerDisplayName(
    healerLookups.get(params.healerUserId)?.full_name,
    'Healer',
    healerProfilesForName[0]?.salutation,
  );

  if ((params.action === 'terminate' || params.action === 'restore') && !normalizedReason) {
    throw new Error('A reason is required for this admin action.');
  }

  if (params.verificationStatus === 'rejected' && !normalizedReason) {
    throw new Error('A reason is required when requesting changes.');
  }

  if (params.action === 'terminate') {
    const reviewTimestamp = new Date().toISOString();

    await terminateHealerProfile({
      healerUserId: params.healerUserId,
    });

    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'healer_terminated',
      entityType: 'healer',
      entityId: params.healerUserId,
      targetUserId: params.healerUserId,
      reason: normalizedReason,
    });

    await upsertHealerReviewCase({
      adminUserId: params.adminUserId,
      healerUserId: params.healerUserId,
      status: 'open',
      priority: 'high',
    });

    invalidateHealerAdminViews(params.healerUserId);

    try {
      await queueHealerReviewOutcomeNotification({
        templateKey: 'healer_access_terminated',
        healerUserId: params.healerUserId,
        healerName,
        reason: normalizedReason,
        reviewTimestamp,
      });
    } catch (notificationError) {
      console.error('Failed to queue healer terminated notification.', {
        healerUserId: params.healerUserId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }

    return;
  }

  if (params.action === 'restore') {
    const reviewTimestamp = new Date().toISOString();

    await restoreHealerProfile({
      healerUserId: params.healerUserId,
    });

    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'healer_restored',
      entityType: 'healer',
      entityId: params.healerUserId,
      targetUserId: params.healerUserId,
      reason: normalizedReason,
    });

    invalidateHealerAdminViews(params.healerUserId);

    try {
      await queueHealerReviewOutcomeNotification({
        templateKey: 'healer_access_restored',
        healerUserId: params.healerUserId,
        healerName,
        reason: normalizedReason,
        reviewTimestamp,
      });
    } catch (notificationError) {
      console.error('Failed to queue healer restored notification.', {
        healerUserId: params.healerUserId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }

    return;
  }

  if (params.action === 'send_reminder') {
    const reviewTimestamp = new Date().toISOString();
    const [healerProfiles, specializationsByHealer, recurringAvailability] = await Promise.all([
      getHealerProfiles({ healerUserIds: [params.healerUserId] }),
      getHealerSpecializationNames([params.healerUserId]),
      getHealerRecurringAvailabilityRule(params.healerUserId),
    ]);
    const healerProfile = healerProfiles[0];

    if (!healerProfile) {
      throw new Error('healer_user_id was not found.');
    }

    const readiness = deriveHealerReadiness(
      healerProfile,
      specializationsByHealer.get(params.healerUserId) ?? [],
      Boolean(recurringAvailability)
    );
    const reminderReason = buildHealerProfileReminderReason(readiness);

    await logAdminAction({
      adminUserId: params.adminUserId,
      actionType: 'healer_profile_reminder_sent',
      entityType: 'healer',
      entityId: params.healerUserId,
      targetUserId: params.healerUserId,
      reason: reminderReason,
    });

    await upsertHealerReviewCase({
      adminUserId: params.adminUserId,
      healerUserId: params.healerUserId,
      status: 'open',
      priority: 'medium',
    });

    invalidateHealerAdminViews(params.healerUserId);

    try {
      await queueHealerReviewOutcomeNotification({
        templateKey: 'healer_profile_reminder',
        healerUserId: params.healerUserId,
        healerName,
        reason: reminderReason,
        reviewTimestamp,
      });
    } catch (notificationError) {
      console.error('Failed to queue healer reminder notification.', {
        healerUserId: params.healerUserId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }

    return;
  }

  if (!params.verificationStatus) {
    throw new Error('verification_status is required.');
  }

  if (params.verificationStatus === 'verified') {
    await ensureHealerReadyForDirectory(params.healerUserId);
  }

  const reviewTimestamp = new Date().toISOString();

  await updateHealerVerificationStatus({
    healerUserId: params.healerUserId,
    verificationStatus: params.verificationStatus,
  });

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .update({
          admin_review_reason:
            params.verificationStatus === 'rejected' ? normalizedReason : null,
          admin_reviewed_by: params.adminUserId,
          admin_reviewed_at: reviewTimestamp,
        })
        .eq('user_id', params.healerUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to save healer review metadata.');
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: `healer_${params.verificationStatus}`,
    entityType: 'healer',
    entityId: params.healerUserId,
    targetUserId: params.healerUserId,
    reason: normalizedReason,
  });

  await upsertHealerReviewCase({
    adminUserId: params.adminUserId,
    healerUserId: params.healerUserId,
    status: params.verificationStatus === 'verified' ? 'resolved' : 'open',
    priority: params.verificationStatus === 'rejected' ? 'high' : 'medium',
  });

  invalidateHealerAdminViews(params.healerUserId);

  if (
    params.verificationStatus === 'verified' ||
    params.verificationStatus === 'rejected'
  ) {
    try {
      await queueHealerReviewOutcomeNotification({
        templateKey:
          params.verificationStatus === 'verified'
            ? 'healer_review_approved'
            : 'healer_review_changes_requested',
        healerUserId: params.healerUserId,
        healerName,
        reason: normalizedReason,
        reviewTimestamp,
      });
    } catch (notificationError) {
      console.error('Failed to queue healer review outcome notification.', {
        healerUserId: params.healerUserId,
        verificationStatus: params.verificationStatus,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }
  }
}

export function invalidateAdminWorkspaceCache(): void {
  revalidateTag(ADMIN_WORKSPACE_CACHE_TAG, 'max');
}
