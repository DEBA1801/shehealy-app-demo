import { createHash, randomBytes } from 'node:crypto';

import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { logAdminAction } from '@/src/features/admin/lib/adminPortal';
import {
  dispatchEmailNotificationsByIds,
  queueEmailNotification,
} from '@/src/shared/lib/notifications';

export const ADMIN_INVITATION_LIFETIME_HOURS = 48;
export const ADMIN_PASSWORD_MIN_LENGTH = 12;
export const ADMIN_INVITATION_ORIGIN = 'https://shehealy.com';

export type AdminInvitationStatus =
  | 'pending'
  | 'accepted'
  | 'revoked'
  | 'expired';

export type AdminInvitationListItem = {
  id: string;
  email: string;
  full_name: string;
  status: AdminInvitationStatus;
  expires_at: string;
  last_sent_at: string;
  created_at: string;
};

export type PublicAdminInvitation = {
  email: string;
  full_name: string;
  status: AdminInvitationStatus;
  expires_at: string;
};

type AdminInvitationRow = AdminInvitationListItem & {
  token_hash: string;
  invited_by_admin_user_id: string | null;
  accepted_user_id: string | null;
};

export class AdminInvitationError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'AdminInvitationError';
    this.statusCode = statusCode;
  }
}

export function normalizeAdminInvitationEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidAdminInvitationEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeAdminInvitationEmail(email));
}

export function hashAdminInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function createAdminInvitationToken(): string {
  return randomBytes(32).toString('base64url');
}

function getInvitationExpiry(now = new Date()): string {
  return new Date(
    now.getTime() + ADMIN_INVITATION_LIFETIME_HOURS * 60 * 60 * 1000
  ).toISOString();
}

async function expireStaleInvitations(): Promise<void> {
  await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_invitations')
        .update({ status: 'expired' })
        .eq('status', 'pending')
        .lte('expires_at', new Date().toISOString()))(),
    8000
  );
}

async function findExistingUser(email: string): Promise<boolean> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('user_directory')
        .select('user_id')
        .ilike('email', email)
        .limit(1))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to check the existing account.');
  }

  return Boolean(data?.length);
}

async function getInviterName(adminUserId: string): Promise<string> {
  const { data } = await withTimeout(
    (async () =>
      supabaseServer
        .from('user_directory')
        .select('full_name, email')
        .eq('user_id', adminUserId)
        .maybeSingle<{ full_name: string | null; email: string | null }>())(),
    8000
  );

  return data?.full_name?.trim() || data?.email?.trim() || 'A SheHealy administrator';
}

async function sendInvitationEmail(params: {
  invitationId: string;
  email: string;
  fullName: string;
  inviterName: string;
  token: string;
  expiresAt: string;
}): Promise<void> {
  const queued = await queueEmailNotification({
    templateKey: 'admin_invitation',
    recipientRole: 'admin',
    recipientUserId: null,
    toEmail: params.email,
    payload: {
      invitee_name: params.fullName,
      inviter_name: params.inviterName,
      invite_url: `${ADMIN_INVITATION_ORIGIN}/admin/invite/${params.token}`,
      expires_at: params.expiresAt,
    },
    idempotencyKey: `admin-invitation:${params.invitationId}:${hashAdminInvitationToken(params.token)}`,
  });

  if (queued.recordId) {
    try {
      await dispatchEmailNotificationsByIds([queued.recordId]);
    } catch (error) {
      console.error('Admin invitation email was queued but could not be sent immediately.', error);
    }
  }
}

export async function listAdminInvitations(): Promise<AdminInvitationListItem[]> {
  await expireStaleInvitations();

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_invitations')
        .select('id, email, full_name, status, expires_at, last_sent_at, created_at')
        .in('status', ['pending', 'expired'])
        .order('created_at', { ascending: false })
        .limit(20))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load admin invitations.');
  }

  return (data ?? []) as AdminInvitationListItem[];
}

export async function createAdminInvitation(params: {
  adminUserId: string;
  email: string;
  fullName: string;
}): Promise<{ invitation: AdminInvitationListItem; resent: boolean }> {
  const email = normalizeAdminInvitationEmail(params.email);
  const fullName = params.fullName.trim();

  if (!isValidAdminInvitationEmail(email)) {
    throw new AdminInvitationError('Enter a valid email address.');
  }

  if (fullName.length < 2 || fullName.length > 120) {
    throw new AdminInvitationError('Enter the administrator’s full name.');
  }

  if (await findExistingUser(email)) {
    throw new AdminInvitationError('An account already exists for this email.', 409);
  }

  await expireStaleInvitations();
  const token = createAdminInvitationToken();
  const now = new Date().toISOString();
  const expiresAt = getInvitationExpiry();
  const tokenHash = hashAdminInvitationToken(token);
  const { data: existing } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_invitations')
        .select('id')
        .eq('email', email)
        .eq('status', 'pending')
        .maybeSingle<{ id: string }>())(),
    8000
  );

  const query = existing
    ? supabaseServer
        .from('admin_invitations')
        .update({
          full_name: fullName,
          token_hash: tokenHash,
          expires_at: expiresAt,
          last_sent_at: now,
          invited_by_admin_user_id: params.adminUserId,
        })
        .eq('id', existing.id)
    : supabaseServer.from('admin_invitations').insert({
        email,
        full_name: fullName,
        token_hash: tokenHash,
        expires_at: expiresAt,
        last_sent_at: now,
        invited_by_admin_user_id: params.adminUserId,
      });
  const { data, error } = await withTimeout(
    (async () =>
      query
        .select('id, email, full_name, status, expires_at, last_sent_at, created_at')
        .single<AdminInvitationListItem>())(),
    8000
  );

  if (error || !data) {
    throw new Error(error?.message || 'Failed to create the invitation.');
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: existing ? 'admin_invitation_resent' : 'admin_invitation_created',
    entityType: 'admin_invitation',
    entityId: data.id,
    metadata: { email },
  });
  await sendInvitationEmail({
    invitationId: data.id,
    email,
    fullName,
    inviterName: await getInviterName(params.adminUserId),
    token,
    expiresAt,
  });

  return { invitation: data, resent: Boolean(existing) };
}

export async function resendAdminInvitation(params: {
  adminUserId: string;
  invitationId: string;
}): Promise<AdminInvitationListItem> {
  await expireStaleInvitations();
  const { data: current, error: currentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_invitations')
        .select('id, email, full_name, status')
        .eq('id', params.invitationId)
        .maybeSingle<{ id: string; email: string; full_name: string; status: AdminInvitationStatus }>())(),
    8000
  );

  if (currentError || !current) {
    throw new AdminInvitationError('Invitation not found.', 404);
  }

  if (current.status === 'accepted' || current.status === 'revoked') {
    throw new AdminInvitationError('This invitation can no longer be sent.', 409);
  }

  if (await findExistingUser(current.email)) {
    throw new AdminInvitationError('An account already exists for this email.', 409);
  }

  const token = createAdminInvitationToken();
  const now = new Date().toISOString();
  const expiresAt = getInvitationExpiry();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_invitations')
        .update({
          token_hash: hashAdminInvitationToken(token),
          status: 'pending',
          expires_at: expiresAt,
          last_sent_at: now,
          invited_by_admin_user_id: params.adminUserId,
          revoked_at: null,
        })
        .eq('id', current.id)
        .in('status', ['pending', 'expired'])
        .select('id, email, full_name, status, expires_at, last_sent_at, created_at')
        .single<AdminInvitationListItem>())(),
    8000
  );

  if (error || !data) {
    throw new Error(error?.message || 'Failed to resend the invitation.');
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'admin_invitation_resent',
    entityType: 'admin_invitation',
    entityId: data.id,
    metadata: { email: data.email },
  });
  await sendInvitationEmail({
    invitationId: data.id,
    email: data.email,
    fullName: data.full_name,
    inviterName: await getInviterName(params.adminUserId),
    token,
    expiresAt,
  });

  return data;
}

export async function revokeAdminInvitation(params: {
  adminUserId: string;
  invitationId: string;
}): Promise<void> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_invitations')
        .update({ status: 'revoked', revoked_at: new Date().toISOString() })
        .eq('id', params.invitationId)
        .eq('status', 'pending')
        .select('id, email')
        .maybeSingle<{ id: string; email: string }>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to revoke the invitation.');
  }

  if (!data) {
    throw new AdminInvitationError('This invitation is no longer pending.', 409);
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'admin_invitation_revoked',
    entityType: 'admin_invitation',
    entityId: data.id,
    metadata: { email: data.email },
  });
}

async function findInvitationByToken(token: string): Promise<AdminInvitationRow | null> {
  const tokenHash = hashAdminInvitationToken(token);
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_invitations')
        .select('id, email, full_name, token_hash, status, invited_by_admin_user_id, accepted_user_id, expires_at, last_sent_at, created_at')
        .eq('token_hash', tokenHash)
        .maybeSingle<AdminInvitationRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to validate the invitation.');
  }

  if (data?.status === 'pending' && new Date(data.expires_at).getTime() <= Date.now()) {
    await supabaseServer
      .from('admin_invitations')
      .update({ status: 'expired' })
      .eq('id', data.id)
      .eq('status', 'pending');
    return { ...data, status: 'expired' };
  }

  return data;
}

export async function getPublicAdminInvitation(
  token: string
): Promise<PublicAdminInvitation | null> {
  if (!token || token.length > 256) {
    return null;
  }

  const invitation = await findInvitationByToken(token);

  return invitation
    ? {
        email: invitation.email,
        full_name: invitation.full_name,
        status: invitation.status,
        expires_at: invitation.expires_at,
      }
    : null;
}

export async function acceptAdminInvitation(params: {
  token: string;
  password: string;
}): Promise<void> {
  if (params.password.length < ADMIN_PASSWORD_MIN_LENGTH) {
    throw new AdminInvitationError(
      `Use at least ${ADMIN_PASSWORD_MIN_LENGTH} characters for your password.`
    );
  }

  const invitation = await findInvitationByToken(params.token);

  if (!invitation) {
    throw new AdminInvitationError('This invitation link is invalid.', 404);
  }

  if (invitation.status !== 'pending') {
    const message =
      invitation.status === 'expired'
        ? 'This invitation has expired. Ask an administrator to resend it.'
        : invitation.status === 'accepted'
          ? 'This invitation has already been used.'
          : 'This invitation has been revoked.';
    throw new AdminInvitationError(message, 409);
  }

  if (await findExistingUser(invitation.email)) {
    throw new AdminInvitationError('An account already exists for this email.', 409);
  }

  const { data: created, error: createError } = await withTimeout(
    supabaseServer.auth.admin.createUser({
      email: invitation.email,
      password: params.password,
      email_confirm: true,
      app_metadata: {
        role: 'admin',
        invited_admin: true,
      },
      user_metadata: {
        full_name: invitation.full_name,
        role: 'admin',
        admin_account_status: 'active',
      },
    }),
    8000
  );

  if (createError || !created.user) {
    throw new Error(createError?.message || 'Failed to create the administrator account.');
  }

  const acceptedAt = new Date().toISOString();
  const { data: accepted, error: acceptError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('admin_invitations')
        .update({
          status: 'accepted',
          accepted_at: acceptedAt,
          accepted_user_id: created.user.id,
        })
        .eq('id', invitation.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle<{ id: string }>())(),
    8000
  );

  if (acceptError || !accepted) {
    await supabaseServer.auth.admin.deleteUser(created.user.id);
    throw new AdminInvitationError(
      'This invitation was already used. No account was created.',
      409
    );
  }

  if (invitation.invited_by_admin_user_id) {
    await logAdminAction({
      adminUserId: invitation.invited_by_admin_user_id,
      actionType: 'admin_invitation_accepted',
      entityType: 'admin_invitation',
      entityId: invitation.id,
      targetUserId: created.user.id,
      metadata: { email: invitation.email },
    });
  }
}
