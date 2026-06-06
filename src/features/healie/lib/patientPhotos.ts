import { supabaseServer } from '@/lib/supabase-server';

export const PATIENT_PROFILE_PHOTO_BUCKET = 'patient-profile-photos';
export const MAX_PATIENT_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;

const SIGNED_URL_TTL_SECONDS = 60 * 60;
const SIGNED_URL_CACHE_TTL_MS = (SIGNED_URL_TTL_SECONDS - 60) * 1000;
const ALLOWED_MIME_TYPE_TO_EXTENSION = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

type AllowedPatientPhotoMimeType = keyof typeof ALLOWED_MIME_TYPE_TO_EXTENSION;

const signedUrlCache = new Map<
  string,
  {
    url: string;
    expiresAt: number;
  }
>();

export function isAllowedPatientPhotoMimeType(
  mimeType: string
): mimeType is AllowedPatientPhotoMimeType {
  return mimeType in ALLOWED_MIME_TYPE_TO_EXTENSION;
}

export function getPatientPhotoExtension(
  mimeType: AllowedPatientPhotoMimeType
): string {
  return ALLOWED_MIME_TYPE_TO_EXTENSION[mimeType];
}

export function getPatientProfilePhotoPath(params: {
  userId: string;
  extension: string;
}): string {
  return `patient/${params.userId}/profile.${params.extension}`;
}

export function getPatientProfilePhotoVariantPaths(userId: string): string[] {
  return Object.values(ALLOWED_MIME_TYPE_TO_EXTENSION).map((extension) =>
    getPatientProfilePhotoPath({ userId, extension })
  );
}

export async function createPatientProfilePhotoSignedUrl(
  photoPath: string | null | undefined
): Promise<string | null> {
  if (!photoPath) {
    return null;
  }

  const cached = signedUrlCache.get(photoPath);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const { data, error } = await supabaseServer.storage
    .from(PATIENT_PROFILE_PHOTO_BUCKET)
    .createSignedUrl(photoPath, SIGNED_URL_TTL_SECONDS);

  if (error) {
    console.error('Failed to create patient photo signed URL:', error);
    return null;
  }

  signedUrlCache.set(photoPath, {
    url: data.signedUrl,
    expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
  });

  return data.signedUrl;
}
