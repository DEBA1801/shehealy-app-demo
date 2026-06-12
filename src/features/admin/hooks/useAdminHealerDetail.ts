'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type {
  AdminHealerDetail,
  AdminHealerMutationAction,
  AdminHealerVerificationStatus,
  AdminNoteRecord,
} from '@/src/features/admin/lib/adminHealers';

type AdminHealerDetailResponse = AdminHealerDetail | { error: string };
type AdminHealerNoteResponse = { note: AdminNoteRecord } | { error: string };

type HealerReviewMutation = {
  verificationStatus?: AdminHealerVerificationStatus;
  action?: AdminHealerMutationAction;
  reason?: string | null;
};

export function useAdminHealerDetail(doctorUserId: string | null | undefined) {
  const [detail, setDetail] = useState<AdminHealerDetail | null>(null);
  const [loading, setLoading] = useState(() => Boolean(doctorUserId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [notePending, setNotePending] = useState(false);

  useEffect(() => {
    if (!doctorUserId) {
      setDetail(null);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return;
    }

    let active = true;

    async function loadDetail(isBackgroundRefresh: boolean) {
      setError(null);
      setLoading(!isBackgroundRefresh);
      setRefreshing(isBackgroundRefresh);

      try {
        const data = await adminFetchJson<AdminHealerDetailResponse>(
          `/api/admin/healers/${doctorUserId}`,
          {
            method: 'GET',
            nextPath: `/admin/healers/${doctorUserId}`,
          }
        );

        if (!active) {
          return;
        }

        if ('error' in data) {
          throw new Error(data.error || 'Failed to load the doctor review record.');
        }

        setDetail(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the doctor review record.'
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadDetail(false);

    return () => {
      active = false;
    };
  }, [doctorUserId]);

  async function reloadDetail() {
    if (!doctorUserId) {
      return;
    }

    setError(null);
    setRefreshing(true);

    try {
      const data = await adminFetchJson<AdminHealerDetailResponse>(
        `/api/admin/healers/${doctorUserId}`,
        {
          method: 'GET',
          nextPath: `/admin/healers/${doctorUserId}`,
        }
      );

      if ('error' in data) {
        throw new Error(data.error || 'Failed to refresh the doctor review record.');
      }

      setDetail(data);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while refreshing the doctor review record.'
      );
      throw caughtError;
    } finally {
      setRefreshing(false);
    }
  }

  async function updateReview(mutation: HealerReviewMutation) {
    if (!doctorUserId) {
      throw new Error('doctorUserId is required.');
    }

    setActionPending(true);
    setError(null);

    try {
      await adminFetchJson<{ success: true } | { error: string }>('/api/admin/healers', {
        method: 'PATCH',
        nextPath: `/admin/healers/${doctorUserId}`,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          doctor_user_id: doctorUserId,
          verification_status: mutation.verificationStatus,
          action: mutation.action,
          reason: mutation.reason ?? null,
        }),
      });

      await reloadDetail();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while updating the doctor profile.'
      );
      throw caughtError;
    } finally {
      setActionPending(false);
    }
  }

  async function addNote(noteText: string) {
    if (!doctorUserId) {
      throw new Error('doctorUserId is required.');
    }

    setNotePending(true);
    setError(null);

    try {
      const response = await adminFetchJson<AdminHealerNoteResponse>(
        `/api/admin/healers/${doctorUserId}/notes`,
        {
          method: 'POST',
          nextPath: `/admin/healers/${doctorUserId}`,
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

  return {
    detail,
    loading,
    refreshing,
    error,
    actionPending,
    notePending,
    reloadDetail,
    addNote,
    updateVerification(verificationStatus: AdminHealerVerificationStatus, reason?: string) {
      return updateReview({
        verificationStatus,
        reason,
      });
    },
    terminateHealer(reason: string) {
      return updateReview({
        action: 'terminate',
        reason,
      });
    },
    restoreHealer(reason: string) {
      return updateReview({
        action: 'restore',
        reason,
      });
    },
    sendReminder() {
      return updateReview({
        action: 'send_reminder',
      });
    },
  };
}
