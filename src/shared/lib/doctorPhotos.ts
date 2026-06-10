import { createHealerProfilePhotoProxyUrl } from './healerPhotos.ts';

export function createDoctorProfilePhotoProxyUrl(
  doctorId: string,
  photoPath: string | null
): string | null {
  return createHealerProfilePhotoProxyUrl(doctorId, photoPath);
}

export { createHealerProfilePhotoProxyUrl } from './healerPhotos.ts';
