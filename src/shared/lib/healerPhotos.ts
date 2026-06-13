export function createHealerProfilePhotoProxyUrl(
  healerId: string,
  photoPath: string | null
): string | null {
  if (!photoPath) {
    return null;
  }

  const encodedHealerId = encodeURIComponent(healerId);
  const encodedPhotoVersion = encodeURIComponent(photoPath);

  return `/api/healie/healers/${encodedHealerId}/photo?v=${encodedPhotoVersion}`;
}
