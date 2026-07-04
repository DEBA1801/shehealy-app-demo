import { supabaseServer } from '../../../../lib/supabase-server.ts';

export const HEALER_PROFILE_PHOTO_BUCKET = 'healer-profile-photos';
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

export function evictHealerProfilePhotoSignedUrls(userId: string): void {
  const variantPaths = getHealerProfilePhotoVariantPaths(userId);
  for (const path of variantPaths) {
    signedUrlCache.delete(path);
  }
}


export async function createHealerProfilePhotoSignedUrl(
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
    .from(HEALER_PROFILE_PHOTO_BUCKET)
    .createSignedUrl(photoPath, SIGNED_URL_TTL_SECONDS);

  if (error) {
    console.error('Failed to create healer photo signed URL:', error);
    return null;
  }

  signedUrlCache.set(photoPath, {
    url: data.signedUrl,
    expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
  });

  return data.signedUrl;
}
