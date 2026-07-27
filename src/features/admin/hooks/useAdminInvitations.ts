'use client';

import { useCallback, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type { AdminInvitationListItem } from '@/src/features/admin/lib/adminInvitations';

type InvitationListResponse = { items: AdminInvitationListItem[] };

export function useAdminInvitations(nextPath: string) {
  const [items, setItems] = useState<AdminInvitationListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const response = await adminFetchJson<InvitationListResponse>(
        '/api/admin/invitations',
        { nextPath, method: 'GET' }
      );
      setItems(response.items);
    } finally {
      setLoading(false);
    }
  }, [nextPath]);

  async function invite(input: { full_name: string; email: string }) {
    setSubmitting(true);

    try {
      const response = await adminFetchJson<{
        success: true;
        invitation: AdminInvitationListItem;
        resent: boolean;
      }>('/api/admin/invitations', {
        nextPath,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      await load();
      return response;
    } finally {
      setSubmitting(false);
    }
  }

  async function act(invitationId: string, action: 'resend' | 'revoke') {
    setActioningId(invitationId);

    try {
      await adminFetchJson<{ success: true }>(
        `/api/admin/invitations/${invitationId}`,
        {
          nextPath,
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        }
      );
      await load();
    } finally {
      setActioningId(null);
    }
  }

  return { items, loading, submitting, actioningId, load, invite, act };
}
