'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type { AdminAppointmentDetail } from '@/src/features/admin/lib/adminAppointments';

type AdminAppointmentDetailResponse = AdminAppointmentDetail | { error: string };

export function useAdminAppointmentDetail(
  appointmentId: string | null | undefined
) {
  const [detail, setDetail] = useState<AdminAppointmentDetail | null>(null);
  const [loading, setLoading] = useState(() => Boolean(appointmentId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!appointmentId) {
      setDetail(null);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    const currentAppointmentId = appointmentId;

    async function loadDetail() {
      setDetail(null);
      setLoading(true);
      setError(null);

      try {
        const data = await adminFetchJson<AdminAppointmentDetailResponse>(
          `/api/admin/appointments/${encodeURIComponent(currentAppointmentId)}`,
          {
            method: 'GET',
            nextPath: `/admin/appointments/${currentAppointmentId}`,
          }
        );

        if (!active) {
          return;
        }

        if ('error' in data) {
          throw new Error(data.error || 'Failed to load appointment detail.');
        }

        setDetail(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the appointment.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDetail();

    return () => {
      active = false;
    };
  }, [appointmentId]);

  return {
    detail,
    loading,
    error,
  };
}
