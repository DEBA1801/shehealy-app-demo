import { revalidateTag } from "next/cache";

export const DOCTOR_WORKSPACE_REVALIDATE_SECONDS = 30;

export function getDoctorWorkspaceTag(doctorUserId: string): string {
  return `doctor-workspace:${doctorUserId}`;
}

export function invalidateDoctorWorkspaceCache(doctorUserId: string): void {
  revalidateTag(getDoctorWorkspaceTag(doctorUserId), { expire: 0 });
}
