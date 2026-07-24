import type { User } from '@supabase/supabase-js';

import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { SESSION_EXPIRED_MESSAGE } from '@/src/shared/lib/customerSafeErrors';
import {
  canUseHealerAccount,
  getAuthAccountType,
} from '../../../shared/lib/authAccountType.ts';
import { queueHealerReviewSubmittedNotifications } from '@/src/shared/lib/notifications';
import { syncAuthUserPhoneNumber } from '@/src/shared/lib/authOtpServer';
import {
  normalizeHealerSalutation,
  type HealerSalutation,
} from '@/src/shared/lib/healerName';
import {
  normalizeHealerSpecialization,
  type HealerSpecialization,
} from '@/src/shared/lib/healerSpecialization';
import {
  invalidateHealerDirectoryCache,
  type HealerConsultationMode,
} from '@/src/shared/lib/healers';

export class HealerAuthError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'HealerAuthError';
    this.statusCode = statusCode;
  }
}

export type HealerEducationEntry = {
  school_college: string;
  degree: string;
  passing_year: string;
};

export type HealerProfileRecord = {
  user_id: string;
  slug: string;
  photo_path?: string | null;
  phone_number: string | null;
  salutation: HealerSalutation;
  specialization: HealerSpecialization | null;
  license_number: string | null;
  years_experience: number;
  bio: string;
  languages: string[];
  education: HealerEducationEntry[];
  consultation_modes: HealerConsultationMode[];
  verification_status: 'pending' | 'verified' | 'rejected';
  verified_at: string | null;
  is_accepting_healies: boolean;
  fee_amount: number | null;
  fee_currency: string | null;
  rating_average?: number | null;
  rating_count?: number | null;
  created_at?: string;
  updated_at?: string;
};

export type MedicalSpecializationRecord = {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  is_active: boolean;
};

export type HealerSpecializationAssignmentRecord = {
  healer_user_id: string;
  specialization_id: number;
  is_primary: boolean;
  specialization?: MedicalSpecializationRecord | null;
};

type RawHealerSpecializationAssignmentRecord = {
  healer_user_id: string;
  specialization_id: number;
  is_primary: boolean;
  specialization?: MedicalSpecializationRecord | MedicalSpecializationRecord[] | null;
};

const ACTIVE_SPECIALIZATIONS_CACHE_TTL_MS = 300_000;
const MENTAL_HEALTH_SPECIALIZATION_KEYWORDS = [
  'mental',
  'psychi',
  'psychology',
  'psychologist',
  'psychiatrist',
  'psychiatry',
  'psychotherapy',
  'psychotherapist',
  'therapy',
  'therapist',
  'counsel',
  'behaviour',
  'behavior',
  'addiction',
  'de-addiction',
  'depression',
  'anxiety',
  'trauma',
  'stress',
  'mindfulness',
  'grief',
  'loss',
  'parent',
  'career',
  'coach',
  'emotional',
  'wellness',
  'cognitive',
  'cbt',
  'relationship',
  'marriage',
  'women',
  'wellbeing',
  'well-being',
  'adolescent',
  'child',
  'family',
  'nutrition',
  'diet',
  'dietician',
];

let activeSpecializationsCache:
  | {
      expiresAt: number;
      data: MedicalSpecializationRecord[];
    }
  | null = null;

let activeSpecializationsPromise: Promise<MedicalSpecializationRecord[]> | null = null;
let healerProfilesSupportPhoneNumber = true;
let healerProfilesSupportSalutation = true;
let healerProfilesSupportSpecialization = true;

function isMissingHealerPhotoColumnError(error: { message?: string } | null | undefined): boolean {
  const message = error?.message?.toLowerCase() ?? '';

  return (
    message.includes('photo_path') &&
    (message.includes('column') || message.includes('schema cache'))
  );
}

function isMissingHealerPhoneColumnError(error: {
  message?: string;
} | null | undefined): boolean {
  const message = error?.message?.toLowerCase() ?? '';

  return (
    message.includes('phone_number') &&
    (message.includes('column') || message.includes('schema cache'))
  );
}

function isMissingHealerSalutationColumnError(error: {
  message?: string;
} | null | undefined): boolean {
  const message = error?.message?.toLowerCase() ?? '';

  return (
    message.includes('salutation') &&
    (message.includes('column') || message.includes('schema cache'))
  );
}

function isMissingHealerSpecializationColumnError(error: {
  message?: string;
} | null | undefined): boolean {
  const message = error?.message?.toLowerCase() ?? '';

  return (
    message.includes('specialization') &&
    (message.includes('column') || message.includes('schema cache'))
  );
}

function getBearerToken(request: Request): string | null {
  const authorizationHeader = request.headers.get('authorization');

  if (!authorizationHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function isMentalHealthSpecialization(entry: MedicalSpecializationRecord): boolean {
  const searchableText = [entry.name, entry.code, entry.description ?? '']
    .join(' ')
    .toLowerCase();

  return MENTAL_HEALTH_SPECIALIZATION_KEYWORDS.some((keyword) =>
    searchableText.includes(keyword)
  );
}

export async function getAuthenticatedHealerFromRequest(
  request: Request
): Promise<User | null> {
  const accessToken = getBearerToken(request);

  if (!accessToken) {
    return null;
  }

  const { data, error } = await withTimeout(
    supabaseServer.auth.getUser(accessToken),
    8000
  );

  if (error) {
    console.warn('Rejected invalid Healer session.', {
      code: error.code ?? null,
      status: error.status ?? null,
    });
    throw new HealerAuthError(SESSION_EXPIRED_MESSAGE, 401);
  }

  return data.user ?? null;
}

export async function requireAuthenticatedHealerFromRequest(
  request: Request
): Promise<User> {
  const user = await getAuthenticatedHealerFromRequest(request);

  if (!user) {
    throw new HealerAuthError('Please sign in to continue.', 401);
  }

  if (!canUseHealerAccount(getAuthAccountType(user))) {
    throw new HealerAuthError(
      'Please sign in with a healer account to continue.',
      403
    );
  }

  return user;
}

export async function getHealerProfileByUserId(
  userId: string
): Promise<HealerProfileRecord | null> {
  const selectColumns = [
    'user_id',
    'slug',
    'photo_path',
    ...(healerProfilesSupportPhoneNumber ? ['phone_number'] : []),
    ...(healerProfilesSupportSalutation ? ['salutation'] : []),
    ...(healerProfilesSupportSpecialization ? ['specialization'] : []),
    'license_number',
    'years_experience',
    'bio',
    'languages',
    'education',
    'consultation_modes',
    'verification_status',
    'verified_at',
    'is_accepting_healies',
    'fee_amount',
    'fee_currency',
    'rating_average',
    'rating_count',
    'created_at',
    'updated_at',
  ].join(', ');
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .select(selectColumns)
        .eq('user_id', userId)
        .maybeSingle<HealerProfileRecord>())(),
    8000
  );

  if (error) {
    if (isMissingHealerSalutationColumnError(error)) {
      healerProfilesSupportSalutation = false;
      return getHealerProfileByUserId(userId);
    }

    if (isMissingHealerSpecializationColumnError(error)) {
      healerProfilesSupportSpecialization = false;
      return getHealerProfileByUserId(userId);
    }

    if (isMissingHealerPhoneColumnError(error)) {
      healerProfilesSupportPhoneNumber = false;
      return getHealerProfileByUserId(userId);
    }

    if (isMissingHealerPhotoColumnError(error)) {
      const fallbackResponse = await withTimeout(
        (async () =>
          supabaseServer
            .from('healer_profiles')
            .select(
              [
                'user_id',
                'slug',
                ...(healerProfilesSupportPhoneNumber ? ['phone_number'] : []),
                ...(healerProfilesSupportSalutation ? ['salutation'] : []),
                ...(healerProfilesSupportSpecialization ? ['specialization'] : []),
                'license_number',
                'years_experience',
                'bio',
                'languages',
                'education',
                'consultation_modes',
                'verification_status',
                'verified_at',
                'is_accepting_healies',
                'fee_amount',
                'fee_currency',
                'rating_average',
                'rating_count',
                'created_at',
                'updated_at',
              ].join(', ')
            )
            .eq('user_id', userId)
            .maybeSingle<Omit<HealerProfileRecord, 'photo_path'>>())(),
        8000
      );

      if (fallbackResponse.error) {
        if (isMissingHealerPhoneColumnError(fallbackResponse.error)) {
          healerProfilesSupportPhoneNumber = false;
          return getHealerProfileByUserId(userId);
        }

        if (isMissingHealerSalutationColumnError(fallbackResponse.error)) {
          healerProfilesSupportSalutation = false;
          return getHealerProfileByUserId(userId);
        }

        if (isMissingHealerSpecializationColumnError(fallbackResponse.error)) {
          healerProfilesSupportSpecialization = false;
          return getHealerProfileByUserId(userId);
        }

        throw new Error(
          fallbackResponse.error.message || 'Failed to load the healer profile.'
        );
      }

      return fallbackResponse.data
        ? {
            ...fallbackResponse.data,
            photo_path: null,
            phone_number: fallbackResponse.data.phone_number ?? null,
            salutation: normalizeHealerSalutation(fallbackResponse.data.salutation),
            specialization: normalizeHealerSpecialization(
              fallbackResponse.data.specialization
            ),
          }
        : null;
    }

    throw new Error(error.message || 'Failed to load the healer profile.');
  }

  return data
    ? {
        ...data,
        phone_number: data.phone_number ?? null,
        salutation: normalizeHealerSalutation(data.salutation),
        specialization: normalizeHealerSpecialization(data.specialization),
      }
    : null;
}

export async function listActiveMedicalSpecializations(): Promise<
  MedicalSpecializationRecord[]
> {
  const now = Date.now();

  if (activeSpecializationsCache && activeSpecializationsCache.expiresAt > now) {
    return activeSpecializationsCache.data;
  }

  if (activeSpecializationsPromise) {
    return activeSpecializationsPromise;
  }

  activeSpecializationsPromise = withTimeout(
    (async () =>
      supabaseServer
        .from('medical_specializations')
        .select('id, name, code, description, is_active')
        .eq('is_active', true)
        .order('name', { ascending: true }))(),
    8000
  )
    .then(({ data, error }) => {
      if (error) {
        throw new Error(error.message || 'Failed to load medical specializations.');
      }

      const records = ((data ?? []) as MedicalSpecializationRecord[]).filter(
        isMentalHealthSpecialization
      );
      activeSpecializationsCache = {
        expiresAt: Date.now() + ACTIVE_SPECIALIZATIONS_CACHE_TTL_MS,
        data: records,
      };

      return records;
    })
    .finally(() => {
      activeSpecializationsPromise = null;
    });

  return activeSpecializationsPromise;
}

export async function getHealerSpecializationsByUserId(
  userId: string
): Promise<HealerSpecializationAssignmentRecord[]> {
  const { data, error } = await withTimeout(
      (async () =>
      supabaseServer
        .from('healer_specialization_assignments')
        .select(
          'healer_user_id, specialization_id, is_primary, specialization:medical_specializations(id, name, code, description, is_active)'
        )
        .eq('healer_user_id', userId)
        .order('is_primary', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load healer specializations.');
  }

  return ((data ?? []) as RawHealerSpecializationAssignmentRecord[])
    .map((entry) => ({
      healer_user_id: entry.healer_user_id,
      specialization_id: entry.specialization_id,
      is_primary: entry.is_primary,
      specialization: Array.isArray(entry.specialization)
        ? (entry.specialization[0] ?? null)
        : (entry.specialization ?? null),
    }))
    .filter((entry) => entry.specialization?.is_active !== false);
}

async function syncHealerSpecializations(params: {
  userId: string;
  specializationIds: number[];
  primarySpecializationId: number;
}): Promise<void> {
  const normalizedIds = [...new Set(params.specializationIds)];

  const { error: deleteError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_specialization_assignments')
        .delete()
        .eq('healer_user_id', params.userId))(),
    8000
  );

  if (deleteError) {
    throw new Error(deleteError.message || 'Failed to reset healer specializations.');
  }

  const { error: insertError } = await withTimeout(
    (async () =>
      supabaseServer.from('healer_specialization_assignments').insert(
        normalizedIds.map((specializationId) => ({
          healer_user_id: params.userId,
          specialization_id: specializationId,
          is_primary: specializationId === params.primarySpecializationId,
        }))
      ))(),
    8000
  );

  if (insertError) {
    throw new Error(insertError.message || 'Failed to save healer specializations.');
  }
}

async function updateHealerUserMetadata(params: {
  userId: string;
  fullName: string;
}): Promise<void> {
  const normalizedFullName = params.fullName.trim();

  const { data: currentUser, error: currentUserError } = await withTimeout(
    supabaseServer.auth.admin.getUserById(params.userId),
    8000
  );

  if (currentUserError) {
    throw new Error(currentUserError.message || 'Failed to load the auth user.');
  }

  const existingMetadata =
    currentUser.user?.user_metadata && typeof currentUser.user.user_metadata === 'object'
      ? currentUser.user.user_metadata
      : {};

  const { error: updateError } = await withTimeout(
    supabaseServer.auth.admin.updateUserById(params.userId, {
      user_metadata: {
        ...existingMetadata,
        full_name: normalizedFullName,
        role: 'healer',
      },
    }),
    8000
  );

  if (updateError) {
    throw new Error(updateError.message || 'Failed to update the auth profile.');
  }
}

export async function upsertHealerProfile(params: {
  userId: string;
  salutation: HealerSalutation;
  specialization: HealerSpecialization;
  fullName: string;
  photoPath: string | null;
  phoneNumber: string;
  licenseNumber: string;
  yearsExperience: number;
  bio: string;
  languages: string[];
  education: HealerEducationEntry[];
  consultationModes: HealerConsultationMode[];
  specializationIds: number[];
  primarySpecializationId: number;
  feeAmount: number | null;
  feeCurrency: string | null;
  isAcceptingHealies: boolean;
}): Promise<HealerProfileRecord> {
  const existingProfile = await getHealerProfileByUserId(params.userId);
  const shouldNotifyReviewSubmitted =
    existingProfile?.verification_status !== 'pending';
  const slugBase = slugify(params.fullName);
  const generatedSlug = slugBase
    ? `${slugBase}-${params.userId.slice(0, 6)}`
    : `healer-${params.userId.slice(0, 6)}`;

  await updateHealerUserMetadata({
    userId: params.userId,
    fullName: params.fullName,
  });

  const { error: profileError } = await withTimeout(
    (async () =>
      supabaseServer.from('profiles').upsert(
        {
          id: params.userId,
          full_name: params.fullName.trim(),
          status: 'active',
          onboarding_completed: true,
        },
        {
          onConflict: 'id',
        }
      ))(),
    8000
  );

  if (profileError) {
    throw new Error(profileError.message || 'Failed to save the healer profile.');
  }

  let savedProfile: HealerProfileRecord;
  const updatePayload = {
    user_id: params.userId,
    slug: existingProfile?.slug ?? generatedSlug,
    photo_path: params.photoPath,
    ...(healerProfilesSupportPhoneNumber
      ? { phone_number: params.phoneNumber.trim() }
      : {}),
    ...(healerProfilesSupportSalutation ? { salutation: params.salutation } : {}),
    ...(healerProfilesSupportSpecialization
      ? { specialization: params.specialization }
      : {}),
    license_number: params.licenseNumber.trim() || null,
    years_experience: params.yearsExperience,
    bio: params.bio.trim(),
    languages: params.languages,
    education: params.education,
    consultation_modes: params.consultationModes,
    verification_status: existingProfile?.verification_status ?? 'pending',
    verified_at: existingProfile?.verified_at ?? null,
    is_accepting_healies: params.isAcceptingHealies,
    fee_amount: params.feeAmount,
    fee_currency: params.feeCurrency?.trim() || null,
  };
  const selectColumns = [
    'user_id',
    'slug',
    'photo_path',
    ...(healerProfilesSupportPhoneNumber ? ['phone_number'] : []),
    ...(healerProfilesSupportSalutation ? ['salutation'] : []),
    ...(healerProfilesSupportSpecialization ? ['specialization'] : []),
    'license_number',
    'years_experience',
    'bio',
    'languages',
    'education',
    'consultation_modes',
    'verification_status',
    'verified_at',
    'is_accepting_healies',
    'fee_amount',
    'fee_currency',
    'rating_average',
    'rating_count',
    'created_at',
    'updated_at',
  ].join(', ');

  const { data, error } = await withTimeout(
        (async () =>
          supabaseServer
            .from('healer_profiles')
            .upsert(updatePayload, {
              onConflict: 'user_id',
            })
        .select(selectColumns)
        .single<HealerProfileRecord>())(),
    8000
  );

  if (error) {
    if (isMissingHealerSalutationColumnError(error)) {
      healerProfilesSupportSalutation = false;
      return upsertHealerProfile(params);
    }

    if (isMissingHealerSpecializationColumnError(error)) {
      healerProfilesSupportSpecialization = false;
      return upsertHealerProfile(params);
    }

    if (isMissingHealerPhoneColumnError(error)) {
      healerProfilesSupportPhoneNumber = false;
      return upsertHealerProfile(params);
    }

    if (isMissingHealerPhotoColumnError(error)) {
      const fallbackResponse = await withTimeout(
        (async () =>
          supabaseServer
            .from('healer_profiles')
            .upsert(
              {
                user_id: params.userId,
                slug: existingProfile?.slug ?? generatedSlug,
                ...(healerProfilesSupportPhoneNumber
                  ? { phone_number: params.phoneNumber.trim() }
                  : {}),
                ...(healerProfilesSupportSalutation
                  ? { salutation: params.salutation }
                  : {}),
                ...(healerProfilesSupportSpecialization
                  ? { specialization: params.specialization }
                  : {}),
                license_number: params.licenseNumber.trim() || null,
                years_experience: params.yearsExperience,
                bio: params.bio.trim(),
                languages: params.languages,
                education: params.education,
                consultation_modes: params.consultationModes,
                verification_status: existingProfile?.verification_status ?? 'pending',
                verified_at: existingProfile?.verified_at ?? null,
                is_accepting_healies: params.isAcceptingHealies,
                fee_amount: params.feeAmount,
                fee_currency: params.feeCurrency?.trim() || null,
              },
              {
                onConflict: 'user_id',
              }
            )
            .select(
              [
                'user_id',
                'slug',
                ...(healerProfilesSupportSalutation ? ['salutation'] : []),
                ...(healerProfilesSupportSpecialization ? ['specialization'] : []),
                'license_number',
                'years_experience',
                'bio',
                'languages',
                'education',
                'consultation_modes',
                'verification_status',
                'verified_at',
                'is_accepting_healies',
                'fee_amount',
                'fee_currency',
                'rating_average',
                'rating_count',
                'created_at',
                'updated_at',
              ].join(', ')
            )
            .single<Omit<HealerProfileRecord, 'photo_path'>>())(),
        8000
      );

      if (fallbackResponse.error) {
        if (isMissingHealerPhoneColumnError(fallbackResponse.error)) {
          healerProfilesSupportPhoneNumber = false;
          return upsertHealerProfile(params);
        }

        if (isMissingHealerSalutationColumnError(fallbackResponse.error)) {
          healerProfilesSupportSalutation = false;
          return upsertHealerProfile(params);
        }

        if (isMissingHealerSpecializationColumnError(fallbackResponse.error)) {
          healerProfilesSupportSpecialization = false;
          return upsertHealerProfile(params);
        }

        throw new Error(
          fallbackResponse.error.message || 'Failed to save the healer portal profile.'
        );
      }

      await syncHealerSpecializations({
        userId: params.userId,
        specializationIds: params.specializationIds,
        primarySpecializationId: params.primarySpecializationId,
      });

      invalidateHealerDirectoryCache();

      savedProfile = {
        ...fallbackResponse.data,
        photo_path: null,
        phone_number: fallbackResponse.data.phone_number ?? null,
        salutation: normalizeHealerSalutation(fallbackResponse.data.salutation),
        specialization: normalizeHealerSpecialization(
          fallbackResponse.data.specialization
        ),
      };
    } else {
      throw new Error(error.message || 'Failed to save the healer portal profile.');
    }
  } else {
    savedProfile = {
      ...data,
      phone_number: data.phone_number ?? null,
      salutation: normalizeHealerSalutation(data.salutation),
      specialization: normalizeHealerSpecialization(data.specialization),
    };
  }

  await syncAuthUserPhoneNumber({
    userId: params.userId,
    phoneNumber: params.phoneNumber,
  });

  await syncHealerSpecializations({
    userId: params.userId,
    specializationIds: params.specializationIds,
    primarySpecializationId: params.primarySpecializationId,
  });

  invalidateHealerDirectoryCache();

  if (shouldNotifyReviewSubmitted && savedProfile.verification_status === 'pending') {
    try {
      await queueHealerReviewSubmittedNotifications({
        healerUserId: params.userId,
        healerName: params.fullName.trim(),
      });
    } catch (notificationError) {
      console.error('Failed to queue healer review submitted notifications.', {
        healerUserId: params.userId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }
  }

  return savedProfile;
}

export function parseHealerEducation(education: unknown): HealerEducationEntry[] {
  if (!Array.isArray(education)) {
    return [];
  }
  return education
    .map((entry) => {
      if (typeof entry === 'string') {
        try {
          return JSON.parse(entry) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
      if (entry && typeof entry === 'object') {
        return entry as Record<string, unknown>;
      }
      return null;
    })
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry): HealerEducationEntry => ({
      school_college: typeof entry.school_college === 'string' ? entry.school_college : '',
      degree: typeof entry.degree === 'string' ? entry.degree : '',
      passing_year: typeof entry.passing_year === 'string' || typeof entry.passing_year === 'number' ? String(entry.passing_year) : '',
    }))
    .filter((entry) => entry.school_college || entry.degree || entry.passing_year);
}
