'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  cacheAdminHealieDetail,
  getCachedOrLoadAdminHealieDetail,
  readCachedAdminHealieDetail,
} from '@/src/features/admin/lib/adminHealieDetailCache';
import type {
  AdminHealieDetail,
  AdminHealieMutationAction,
} from '@/src/features/admin/lib/adminHealies';
import type { AdminNoteRecord } from '@/src/features/admin/lib/adminHealers';
import type { HealieOutreachStatus } from '@/src/features/healie/lib/healieAdminControls';

type AdminHealieDetailResponse = AdminHealieDetail | { error: string };
type AdminHealieNoteResponse = { note: AdminNoteRecord } | { error: string };

type HealieMutation = {
  action: AdminHealieMutationAction;
  reason?: string | null;
  outreachStatus?: HealieOutreachStatus;
  appointmentId?: string | null;
  notificationId?: string | null;
};

type DeleteHealieUserInput = {
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
};

function getHealieDetailNextPath(healieUserId: string): string {
  return `/admin/healies/${healieUserId}`;
}

async function requestAdminHealieDetail(
  healieUserId: string
): Promise<AdminHealieDetail> {
  const data = await adminFetchJson<AdminHealieDetailResponse>(
    `/api/admin/healies/${healieUserId}`,
    {
      method: 'GET',
      nextPath: getHealieDetailNextPath(healieUserId),
    }
  );

  if ('error' in data) {
    throw new Error(data.error || 'Failed to load the patient support record.');
  }

  return data;
}

export async function prefetchAdminHealieDetail(
  healieUserId: string
): Promise<void> {
  if (!healieUserId) {
    return;
  }

  try {
    await getCachedOrLoadAdminHealieDetail(healieUserId, () =>
      requestAdminHealieDetail(healieUserId)
    );
  } catch {
    // Prefetch should not block navigation.
  }
}

export function useAdminHealieDetail(healieUserId: string | null | undefined) {
  const initialDetail = healieUserId
    ? readCachedAdminHealieDetail<AdminHealieDetail>(healieUserId)
    : null;
  const [detail, setDetail] = useState<AdminHealieDetail | null>(initialDetail);
  const [loading, setLoading] = useState(() => Boolean(healieUserId) && !initialDetail);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [notePending, setNotePending] = useState(false);

  useEffect(() => {
    if (!healieUserId) {
      setDetail(null);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return;
    }

    let active = true;
    const currentHealieUserId = healieUserId;

    const cachedDetail = readCachedAdminHealieDetail<AdminHealieDetail>(
      currentHealieUserId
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
        const data = await getCachedOrLoadAdminHealieDetail(currentHealieUserId, () =>
          requestAdminHealieDetail(currentHealieUserId)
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
  }, [healieUserId]);

  async function reloadDetail() {
    if (!healieUserId) {
      return;
    }

    setError(null);
    setRefreshing(true);

    try {
      const data = await requestAdminHealieDetail(healieUserId);

      cacheAdminHealieDetail(healieUserId, data);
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

  async function runAction(mutation: HealieMutation) {
    if (!healieUserId) {
      throw new Error('healieUserId is required.');
    }

    setActionPending(true);
    setError(null);

    try {
      const response = await adminFetchJson<{ success: true } | { error: string }>(
        '/api/admin/healies',
        {
          method: 'PATCH',
          nextPath: `/admin/healies/${healieUserId}`,
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            healie_user_id: healieUserId,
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
    if (!healieUserId) {
      throw new Error('healieUserId is required.');
    }

    setNotePending(true);
    setError(null);

    try {
      const response = await adminFetchJson<AdminHealieNoteResponse>(
        `/api/admin/healies/${healieUserId}/notes`,
        {
          method: 'POST',
          nextPath: getHealieDetailNextPath(healieUserId),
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

  async function deleteUser(input: DeleteHealieUserInput) {
    if (!healieUserId) {
      throw new Error('healieUserId is required.');
    }

    setActionPending(true);
    setError(null);

    try {
      const response = await adminFetchJson<{ success: true } | { error: string }>(
        '/api/admin/users',
        {
          method: 'PATCH',
          nextPath: getHealieDetailNextPath(healieUserId),
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'delete_account',
            user_id: healieUserId,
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
