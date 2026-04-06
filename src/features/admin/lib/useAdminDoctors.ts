'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type { AdminDoctorRecord, AdminDoctorsResponse } from '@/src/features/admin/lib/adminDoctors';

export function useAdminDoctors(nextPath: string) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [doctors, setDoctors] = useState<AdminDoctorRecord[]>([]);
  const [actioningDoctorId, setActioningDoctorId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDoctors() {
      setLoading(true);
      setError(null);

      try {
        const data = await adminFetchJson<AdminDoctorsResponse>('/api/admin/doctors', {
          nextPath,
          method: 'GET',
        });

        if (!active) {
          return;
        }

        if (!('doctors' in data)) {
          throw new Error('Failed to load the admin doctor directory.');
        }

        setDoctors(data.doctors);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the admin workspace.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDoctors();

    return () => {
      active = false;
    };
  }, [nextPath]);

  async function patchDoctor(
    doctorUserId: string,
    body: Record<string, unknown>,
    updater: (doctor: AdminDoctorRecord) => AdminDoctorRecord
  ) {
    setError(null);
    setActioningDoctorId(doctorUserId);

    try {
      await adminFetchJson<{ success: true }>('/api/admin/doctors', {
        nextPath,
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          doctor_user_id: doctorUserId,
          ...body,
        }),
      });

      setDoctors((current) =>
        current.map((doctor) =>
          doctor.user_id === doctorUserId ? updater(doctor) : doctor
        )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while updating the doctor profile.'
      );
    } finally {
      setActioningDoctorId(null);
    }
  }

  return {
    loading,
    error,
    doctors,
    actioningDoctorId,
    updateVerification(
      doctorUserId: string,
      verificationStatus: 'pending' | 'verified' | 'rejected',
      reason?: string
    ) {
      return patchDoctor(
        doctorUserId,
        {
          verification_status: verificationStatus,
          reason: reason ?? null,
        },
        (doctor) => ({
          ...doctor,
          verification_status: verificationStatus,
          admin_review_reason:
            verificationStatus === 'rejected' ? reason?.trim() ?? null : null,
          admin_reviewed_at: new Date().toISOString(),
        })
      );
    },
    terminateDoctor(doctorUserId: string, reason: string) {
      return patchDoctor(
        doctorUserId,
        {
          action: 'terminate',
          reason,
        },
        (doctor) => ({
          ...doctor,
          is_accepting_patients: false,
          terminated: true,
        })
      );
    },
    restoreDoctor(doctorUserId: string, reason: string) {
      return patchDoctor(
        doctorUserId,
        {
          action: 'restore',
          reason,
        },
        (doctor) => ({
          ...doctor,
          is_accepting_patients: true,
          terminated: false,
        })
      );
    },
  };
}
