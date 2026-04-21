export function createDoctorProfilePhotoProxyUrl(
  doctorId: string,
  photoPath: string | null
): string | null {
  if (!photoPath) {
    return null;
  }

  const encodedDoctorId = encodeURIComponent(doctorId);
  const encodedPhotoVersion = encodeURIComponent(photoPath);

  return `/api/patient/doctors/${encodedDoctorId}/photo?v=${encodedPhotoVersion}`;
}
