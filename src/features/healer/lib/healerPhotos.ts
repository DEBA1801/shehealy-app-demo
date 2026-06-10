import { supabaseServer } from '@/lib/supabase-server';

export const HEALER_PROFILE_PHOTO_BUCKET = 'healer-profile-photos';
const LEGACY_DOCTOR_PROFILE_PHOTO_BUCKET = 'doctor-profile-photos';
export const MAX_HEALER_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;

const SIGNED_URL_TTL_SECONDS = 60 * 60;
const SIGNED_URL_CACHE_TTL_MS = (SIGNED_URL_TTL_SECONDS - 60) * 1000;
const ALLOWED_MIME_TYPE_TO_EXTENSION = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

type AllowedHealerPhotoMimeType = keyof typeof ALLOWED_MIME_TYPE_TO_EXTENSION;

const signedUrlCache = new Map<
  string,
  {
    url: string;
    expiresAt: number;
  }
>();

type PhotoStorageCandidate = {
  bucket: string;
  path: string;
};

function getHealerProfilePhotoStorageCandidates(
  photoPath: string
): PhotoStorageCandidate[] {
  const candidates: PhotoStorageCandidate[] = [
    { bucket: HEALER_PROFILE_PHOTO_BUCKET, path: photoPath },
  ];

  if (photoPath.startsWith('doctor/')) {
    candidates.push({
      bucket: LEGACY_DOCTOR_PROFILE_PHOTO_BUCKET,
      path: photoPath,
    });
    candidates.push({
      bucket: HEALER_PROFILE_PHOTO_BUCKET,
      path: photoPath.replace(/^doctor\//, 'healer/'),
    });
  }

  if (photoPath.startsWith('healer/')) {
    candidates.push({
      bucket: LEGACY_DOCTOR_PROFILE_PHOTO_BUCKET,
      path: photoPath.replace(/^healer\//, 'doctor/'),
    });
  }

  return candidates.filter(
    (candidate, index, allCandidates) =>
      allCandidates.findIndex(
        (entry) =>
          entry.bucket === candidate.bucket && entry.path === candidate.path
      ) === index
  );
}

export function isAllowedHealerPhotoMimeType(
  mimeType: string
): mimeType is AllowedHealerPhotoMimeType {
  return mimeType in ALLOWED_MIME_TYPE_TO_EXTENSION;
}

export function getHealerPhotoExtension(
  mimeType: AllowedHealerPhotoMimeType
): string {
  return ALLOWED_MIME_TYPE_TO_EXTENSION[mimeType];
}

export function getHealerProfilePhotoPath(params: {
  userId: string;
  extension: string;
}): string {
  return `healer/${params.userId}/profile.${params.extension}`;
}

export function getHealerProfilePhotoVariantPaths(userId: string): string[] {
  return Object.values(ALLOWED_MIME_TYPE_TO_EXTENSION).map((extension) =>
    getHealerProfilePhotoPath({ userId, extension })
  );
}

export async function createHealerProfilePhotoSignedUrl(
  photoPath: string | null | undefined
): Promise<string | null> {
  if (!photoPath) {
    return null;
  }

  let lastError: unknown = null;

  for (const candidate of getHealerProfilePhotoStorageCandidates(photoPath)) {
    const cacheKey = `${candidate.bucket}:${candidate.path}`;
    const cached = signedUrlCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.url;
    }

    const { data, error } = await supabaseServer.storage
      .from(candidate.bucket)
      .createSignedUrl(candidate.path, SIGNED_URL_TTL_SECONDS);

    if (error) {
      lastError = error;
      continue;
    }

    signedUrlCache.set(cacheKey, {
      url: data.signedUrl,
      expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
    });

    return data.signedUrl;
  }

  console.error('Failed to create healer photo signed URL:', lastError);
  return null;
}
