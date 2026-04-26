'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type { AdminAppointmentDetail } from '@/src/features/admin/lib/adminAppointments';

type AdminAppointmentDetailResponse = AdminAppointmentDetail | { error: string };
type AdminAppointmentMarkPaidResponse =
  | {
      success: true;
      detail: AdminAppointmentDetail;
    }
  | { error: string };

async function requestAdminAppointmentDetail(
  appointmentId: string
): Promise<AdminAppointmentDetail> {
  const data = await adminFetchJson<AdminAppointmentDetailResponse>(
    `/api/admin/appointments/${encodeURIComponent(appointmentId)}`,
    {
      method: 'GET',
      nextPath: `/admin/appointments/${appointmentId}`,
    }
  );

  if ('error' in data) {
    throw new Error(data.error || 'Failed to load appointment detail.');
  }

  return data;
}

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
        const data = await requestAdminAppointmentDetail(currentAppointmentId);

        if (!active) {
          return;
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

  async function reloadDetail(): Promise<AdminAppointmentDetail | null> {
    if (!appointmentId) {
      return null;
    }

    setError(null);
    const data = await requestAdminAppointmentDetail(appointmentId);
    setDetail(data);
    return data;
  }

  async function markPaymentPaid(params: {
    reason: string;
    razorpayPaymentId: string | null;
  }): Promise<AdminAppointmentDetail> {
    if (!appointmentId) {
      throw new Error('appointmentId is required.');
    }

    setError(null);
    const data = await adminFetchJson<AdminAppointmentMarkPaidResponse>(
      `/api/admin/appointments/${encodeURIComponent(appointmentId)}/payment/mark-paid`,
      {
        method: 'POST',
        nextPath: `/admin/appointments/${appointmentId}`,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reason: params.reason,
          razorpay_payment_id: params.razorpayPaymentId,
        }),
      }
    );

    if ('error' in data) {
      throw new Error(data.error || 'Failed to mark appointment paid.');
    }

    setDetail(data.detail);
    return data.detail;
  }

  return {
    detail,
    loading,
    error,
    reloadDetail,
    markPaymentPaid,
  };
}
