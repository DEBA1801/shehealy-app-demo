'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type {
  AdminAppointmentDetail,
  AdminAppointmentRefundStatus,
} from '@/src/features/admin/lib/adminAppointments';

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

  async function mutateCancellationRequest(params: {
    action:
      | 'approve_cancellation_request'
      | 'decline_cancellation_request'
      | 'record_refund_status';
    requestId?: string | null;
    reason?: string | null;
    refundStatus?: AdminAppointmentRefundStatus | null;
    amountSubunits?: number | null;
    currency?: string | null;
    providerRefundId?: string | null;
    notes?: string | null;
  }): Promise<AdminAppointmentDetail> {
    if (!appointmentId) {
      throw new Error('appointmentId is required.');
    }

    setError(null);
    const data = await adminFetchJson<AdminAppointmentMarkPaidResponse>(
      `/api/admin/appointments/${encodeURIComponent(appointmentId)}`,
      {
        method: 'PATCH',
        nextPath: `/admin/appointments/${appointmentId}`,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: params.action,
          request_id: params.requestId ?? null,
          reason: params.reason ?? null,
          refund_status: params.refundStatus ?? null,
          amount_subunits: params.amountSubunits ?? null,
          currency: params.currency ?? null,
          provider_refund_id: params.providerRefundId ?? null,
          notes: params.notes ?? null,
        }),
      }
    );

    if ('error' in data) {
      throw new Error(data.error || 'Failed to update cancellation request.');
    }

    setDetail(data.detail);
    return data.detail;
  }

  async function mutateLegacyFreeAppointment(
    action:
      | 'confirm_legacy_free_appointment'
      | 'cancel_legacy_free_appointment'
  ): Promise<AdminAppointmentDetail> {
    if (!appointmentId) {
      throw new Error('appointmentId is required.');
    }

    setError(null);
    const data = await adminFetchJson<AdminAppointmentMarkPaidResponse>(
      `/api/admin/appointments/${encodeURIComponent(appointmentId)}`,
      {
        method: 'PATCH',
        nextPath: `/admin/appointments/${appointmentId}`,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action }),
      }
    );

    if ('error' in data) {
      throw new Error(data.error || 'Failed to update the appointment.');
    }

    setDetail(data.detail);
    return data.detail;
  }

  async function rescheduleAppointment(params: {
    startsAt: string;
    endsAt: string;
    reason: string;
    notifyHealie: boolean;
    notifyHealer: boolean;
  }): Promise<AdminAppointmentDetail> {
    if (!appointmentId) {
      throw new Error('appointmentId is required.');
    }

    setError(null);
    const data = await adminFetchJson<AdminAppointmentMarkPaidResponse>(
      `/api/admin/appointments/${encodeURIComponent(appointmentId)}`,
      {
        method: 'PATCH',
        nextPath: `/admin/appointments/${appointmentId}`,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'reschedule_appointment',
          starts_at: params.startsAt,
          ends_at: params.endsAt,
          reason: params.reason,
          notify_healie: params.notifyHealie,
          notify_healer: params.notifyHealer,
        }),
      }
    );

    if ('error' in data) {
      throw new Error(data.error || 'Failed to reschedule the appointment.');
    }

    setDetail(data.detail);
    return data.detail;
  }

  async function cancelAppointment(reason: string): Promise<AdminAppointmentDetail> {
    if (!appointmentId) {
      throw new Error('appointmentId is required.');
    }

    setError(null);
    const data = await adminFetchJson<AdminAppointmentMarkPaidResponse>(
      `/api/admin/appointments/${encodeURIComponent(appointmentId)}`,
      {
        method: 'PATCH',
        nextPath: `/admin/appointments/${appointmentId}`,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'cancel_appointment',
          reason,
        }),
      }
    );

    if ('error' in data) {
      throw new Error(data.error || 'Failed to cancel the appointment.');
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
    mutateCancellationRequest,
    mutateLegacyFreeAppointment,
    rescheduleAppointment,
    cancelAppointment,
  };
}
