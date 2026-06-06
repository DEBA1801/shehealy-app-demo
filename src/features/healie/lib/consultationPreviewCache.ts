'use client';

import type {
  AppointmentDetail,
  AppointmentRecord,
  AppointmentStatus,
} from '@/src/shared/lib/appointments';
import type { DoctorRecord } from '@/src/shared/lib/doctors';

const CONSULTATION_PREVIEW_CACHE_PREFIX = 'shehealy:patient-consultation-preview:';
const CONSULTATION_PREVIEW_CACHE_TTL_MS = 3 * 60_000;

type CachedConsultationPreview = {
  detail: AppointmentDetail;
  expiresAt: number;
};

const memoryCache = new Map<string, CachedConsultationPreview>();

function getCacheKey(appointmentId: string): string {
  return `${CONSULTATION_PREVIEW_CACHE_PREFIX}${appointmentId}`;
}

function isFresh(entry: CachedConsultationPreview): boolean {
  return entry.expiresAt > Date.now();
}

function readSessionCache(appointmentId: string): AppointmentDetail | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const rawEntry = window.sessionStorage.getItem(getCacheKey(appointmentId));

    if (!rawEntry) {
      return null;
    }

    const entry = JSON.parse(rawEntry) as CachedConsultationPreview;

    if (!entry?.detail || !isFresh(entry)) {
      window.sessionStorage.removeItem(getCacheKey(appointmentId));
      return null;
    }

    memoryCache.set(appointmentId, entry);
    return entry.detail;
  } catch {
    return null;
  }
}

export function buildPatientConsultationPreview(params: {
  appointment: AppointmentRecord;
  doctor: DoctorRecord;
  status?: AppointmentStatus;
}): AppointmentDetail {
  return {
    appointment: {
      ...params.appointment,
      status: params.status ?? params.appointment.status,
    },
    payment: null,
    video_access: {
      available: false,
      can_join: false,
      blocked_reason:
        params.appointment.consultation_mode === 'video'
          ? 'appointment_not_ready'
          : 'not_video_appointment',
      join_path: null,
      room_name: null,
    },
    doctor: {
      user_id: params.doctor.userId,
      slug: params.doctor.slug ?? params.appointment.doctor_slug,
      name: params.doctor.name,
      title: params.doctor.title,
      specialization: params.doctor.specialization || null,
      experience_years: params.doctor.experienceYears ?? null,
      languages: params.doctor.languages,
      consultation_modes: params.doctor.consultationModes,
      city: params.doctor.city || null,
      bio: params.doctor.bio || null,
      fee_amount: params.appointment.price_amount ?? params.doctor.feeAmount,
      fee_currency: params.appointment.currency ?? params.doctor.feeCurrency,
    },
    consultation_note: null,
  };
}

export function cachePatientConsultationPreview(detail: AppointmentDetail): void {
  const entry: CachedConsultationPreview = {
    detail,
    expiresAt: Date.now() + CONSULTATION_PREVIEW_CACHE_TTL_MS,
  };

  memoryCache.set(detail.appointment.id, entry);

  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(
      getCacheKey(detail.appointment.id),
      JSON.stringify(entry)
    );
  } catch {
    // Session storage is only a perceived-speed cache.
  }
}

export function readCachedPatientConsultation(
  appointmentId: string,
  options?: { includeSessionStorage?: boolean }
): AppointmentDetail | null {
  const memoryEntry = memoryCache.get(appointmentId);

  if (memoryEntry) {
    if (isFresh(memoryEntry)) {
      return memoryEntry.detail;
    }

    memoryCache.delete(appointmentId);
  }

  if (options?.includeSessionStorage === false) {
    return null;
  }

  return readSessionCache(appointmentId);
}
