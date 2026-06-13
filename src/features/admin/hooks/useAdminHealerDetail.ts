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

export function useAdminHealerDetail(healerUserId: string | null | undefined) {
  const [detail, setDetail] = useState<AdminHealerDetail | null>(null);
  const [loading, setLoading] = useState(() => Boolean(healerUserId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [notePending, setNotePending] = useState(false);

  useEffect(() => {
    if (!healerUserId) {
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
          `/api/admin/healers/${healerUserId}`,
          {
            method: 'GET',
            nextPath: `/admin/healers/${healerUserId}`,
          }
        );

        if (!active) {
          return;
        }

        if ('error' in data) {
          throw new Error(data.error || 'Failed to load the healer review record.');
        }

        setDetail(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the healer review record.'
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
  }, [healerUserId]);

  async function reloadDetail() {
    if (!healerUserId) {
      return;
    }

    setError(null);
    setRefreshing(true);

    try {
      const data = await adminFetchJson<AdminHealerDetailResponse>(
        `/api/admin/healers/${healerUserId}`,
        {
          method: 'GET',
          nextPath: `/admin/healers/${healerUserId}`,
        }
      );

      if ('error' in data) {
        throw new Error(data.error || 'Failed to refresh the healer review record.');
      }

      setDetail(data);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while refreshing the healer review record.'
      );
      throw caughtError;
    } finally {
      setRefreshing(false);
    }
  }

  async function updateReview(mutation: HealerReviewMutation) {
    if (!healerUserId) {
      throw new Error('healerUserId is required.');
    }

    setActionPending(true);
    setError(null);

    try {
      await adminFetchJson<{ success: true } | { error: string }>('/api/admin/healers', {
        method: 'PATCH',
        nextPath: `/admin/healers/${healerUserId}`,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          healer_user_id: healerUserId,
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
          : 'Something went wrong while updating the healer profile.'
      );
      throw caughtError;
    } finally {
      setActionPending(false);
    }
  }

  async function addNote(noteText: string) {
    if (!healerUserId) {
      throw new Error('healerUserId is required.');
    }

    setNotePending(true);
    setError(null);

    try {
      const response = await adminFetchJson<AdminHealerNoteResponse>(
        `/api/admin/healers/${healerUserId}/notes`,
        {
          method: 'POST',
          nextPath: `/admin/healers/${healerUserId}`,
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
