'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  cacheAdminPatientDetail,
  getCachedOrLoadAdminPatientDetail,
  readCachedAdminPatientDetail,
} from '@/src/features/admin/lib/adminPatientDetailCache';
import type {
  AdminPatientDetail,
  AdminPatientMutationAction,
} from '@/src/features/admin/lib/adminPatients';
import type { AdminNoteRecord } from '@/src/features/admin/lib/adminDoctors';
import type { PatientOutreachStatus } from '@/src/features/patient/lib/patientAdminControls';

type AdminPatientDetailResponse = AdminPatientDetail | { error: string };
type AdminPatientNoteResponse = { note: AdminNoteRecord } | { error: string };

type PatientMutation = {
  action: AdminPatientMutationAction;
  reason?: string | null;
  outreachStatus?: PatientOutreachStatus;
  appointmentId?: string | null;
  notificationId?: string | null;
};

type DeletePatientUserInput = {
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
};

function getPatientDetailNextPath(patientUserId: string): string {
  return `/admin/patients/${patientUserId}`;
}

async function requestAdminPatientDetail(
  patientUserId: string
): Promise<AdminPatientDetail> {
  const data = await adminFetchJson<AdminPatientDetailResponse>(
    `/api/admin/patients/${patientUserId}`,
    {
      method: 'GET',
      nextPath: getPatientDetailNextPath(patientUserId),
    }
  );

  if ('error' in data) {
    throw new Error(data.error || 'Failed to load the patient support record.');
  }

  return data;
}

export async function prefetchAdminPatientDetail(
  patientUserId: string
): Promise<void> {
  if (!patientUserId) {
    return;
  }

  try {
    await getCachedOrLoadAdminPatientDetail(patientUserId, () =>
      requestAdminPatientDetail(patientUserId)
    );
  } catch {
    // Prefetch should not block navigation.
  }
}

export function useAdminPatientDetail(patientUserId: string | null | undefined) {
  const initialDetail = patientUserId
    ? readCachedAdminPatientDetail<AdminPatientDetail>(patientUserId)
    : null;
  const [detail, setDetail] = useState<AdminPatientDetail | null>(initialDetail);
  const [loading, setLoading] = useState(() => Boolean(patientUserId) && !initialDetail);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [notePending, setNotePending] = useState(false);

  useEffect(() => {
    if (!patientUserId) {
      setDetail(null);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return;
    }

    let active = true;
    const currentPatientUserId = patientUserId;

    const cachedDetail = readCachedAdminPatientDetail<AdminPatientDetail>(
      currentPatientUserId
    );

    if (cachedDetail) {
      setDetail(cachedDetail);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setDetail(null);

    async function loadDetail() {
      setError(null);
      setLoading(true);
      setRefreshing(false);

      try {
        const data = await getCachedOrLoadAdminPatientDetail(currentPatientUserId, () =>
          requestAdminPatientDetail(currentPatientUserId)
        );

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
            : 'Something went wrong while loading the patient support record.'
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadDetail();

    return () => {
      active = false;
    };
  }, [patientUserId]);

  async function reloadDetail() {
    if (!patientUserId) {
      return;
    }

    setError(null);
    setRefreshing(true);

    try {
      const data = await requestAdminPatientDetail(patientUserId);

      cacheAdminPatientDetail(patientUserId, data);
      setDetail(data);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while refreshing the patient record.'
      );
      throw caughtError;
    } finally {
      setRefreshing(false);
    }
  }

  async function runAction(mutation: PatientMutation) {
    if (!patientUserId) {
      throw new Error('patientUserId is required.');
    }

    setActionPending(true);
    setError(null);

    try {
      const response = await adminFetchJson<{ success: true } | { error: string }>(
        '/api/admin/patients',
        {
          method: 'PATCH',
          nextPath: `/admin/patients/${patientUserId}`,
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            patient_user_id: patientUserId,
            action: mutation.action,
            reason: mutation.reason ?? null,
            outreach_status: mutation.outreachStatus,
            appointment_id: mutation.appointmentId ?? null,
            notification_id: mutation.notificationId ?? null,
          }),
        }
      );

      if ('error' in response) {
        throw new Error(response.error || 'Failed to update the patient record.');
      }

      await reloadDetail();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while updating the patient record.'
      );
      throw caughtError;
    } finally {
      setActionPending(false);
    }
  }

  async function addNote(noteText: string) {
    if (!patientUserId) {
      throw new Error('patientUserId is required.');
    }

    setNotePending(true);
    setError(null);

    try {
      const response = await adminFetchJson<AdminPatientNoteResponse>(
        `/api/admin/patients/${patientUserId}/notes`,
        {
          method: 'POST',
          nextPath: getPatientDetailNextPath(patientUserId),
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            note_text: noteText,
          }),
        }
      );

      if ('error' in response) {
        throw new Error(response.error || 'Failed to save the note.');
      }

      await reloadDetail();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while saving the note.'
      );
      throw caughtError;
    } finally {
      setNotePending(false);
    }
  }

  async function deleteUser(input: DeletePatientUserInput) {
    if (!patientUserId) {
      throw new Error('patientUserId is required.');
    }

    setActionPending(true);
    setError(null);

    try {
      const response = await adminFetchJson<{ success: true } | { error: string }>(
        '/api/admin/users',
        {
          method: 'PATCH',
          nextPath: getPatientDetailNextPath(patientUserId),
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'delete_account',
            user_id: patientUserId,
            role: 'patient',
            full_name: input.fullName,
            email: input.email ?? null,
            phone_number: input.phoneNumber ?? null,
          }),
        }
      );

      if ('error' in response) {
        throw new Error(response.error || 'Failed to delete the user.');
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while deleting the user.'
      );
      throw caughtError;
    } finally {
      setActionPending(false);
    }
  }

  return {
    detail,
    loading,
    refreshing,
    error,
    actionPending,
    notePending,
    reloadDetail,
    addNote,
    runAction,
    deleteUser,
  };
}
