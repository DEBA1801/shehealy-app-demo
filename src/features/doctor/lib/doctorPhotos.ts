import { supabaseServer } from '@/lib/supabase-server';

export const DOCTOR_PROFILE_PHOTO_BUCKET = 'doctor-profile-photos';
export const MAX_DOCTOR_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;

const SIGNED_URL_TTL_SECONDS = 60 * 60;
const SIGNED_URL_CACHE_TTL_MS = (SIGNED_URL_TTL_SECONDS - 60) * 1000;
const ALLOWED_MIME_TYPE_TO_EXTENSION = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

type AllowedDoctorPhotoMimeType = keyof typeof ALLOWED_MIME_TYPE_TO_EXTENSION;

const signedUrlCache = new Map<
  string,
  {
    url: string;
    expiresAt: number;
  }
>();

export function isAllowedDoctorPhotoMimeType(
  mimeType: string
): mimeType is AllowedDoctorPhotoMimeType {
  return mimeType in ALLOWED_MIME_TYPE_TO_EXTENSION;
}

export function getDoctorPhotoExtension(
  mimeType: AllowedDoctorPhotoMimeType
): string {
  return ALLOWED_MIME_TYPE_TO_EXTENSION[mimeType];
}

export function getDoctorProfilePhotoPath(params: {
  userId: string;
  extension: string;
}): string {
  return `doctor/${params.userId}/profile.${params.extension}`;
}

export function getDoctorProfilePhotoVariantPaths(userId: string): string[] {
  return Object.values(ALLOWED_MIME_TYPE_TO_EXTENSION).map((extension) =>
    getDoctorProfilePhotoPath({ userId, extension })
  );
}

export async function createDoctorProfilePhotoSignedUrl(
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
    .from(DOCTOR_PROFILE_PHOTO_BUCKET)
    .createSignedUrl(photoPath, SIGNED_URL_TTL_SECONDS);

  if (error) {
    console.error('Failed to create doctor photo signed URL:', error);
    return null;
  }

  signedUrlCache.set(photoPath, {
    url: data.signedUrl,
    expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
  });

  return data.signedUrl;
}
