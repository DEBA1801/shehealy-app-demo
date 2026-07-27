'use client';

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';

import AdminInlineLoader from '@/src/features/admin/components/AdminInlineLoader';
import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { useAdminInvitations } from '@/src/features/admin/hooks/useAdminInvitations';
import { useAdminUsers } from '@/src/features/admin/hooks/useAdminUsers';
import type {
  AdminUserListItem,
  AdminUserRole,
  AdminUserRoleFilter,
  AdminUsersListResponse,
} from '@/src/features/admin/lib/adminUsers';
import { formatAdminDateTime } from '@/src/features/admin/lib/adminHealers';
import { SUCCESS_TOAST_AUTO_DISMISS_MS } from '@/src/shared/lib/toast';

const ACTION_MENU_WIDTH = 220;
const ACTION_MENU_ESTIMATED_HEIGHT = 176;
const ACTION_MENU_GAP = 8;
const ACTION_MENU_VIEWPORT_PADDING = 16;

const ROLE_FILTER_LABELS: Record<AdminUserRoleFilter, string> = {
  all: 'All users',
  healie: 'Healies',
  healer: 'Healers',
  admin: 'Admins',
};

type ActionMenuPosition = {
  top: number;
  left: number;
};

type UserModalState =
  | { type: 'invite-admin' }
  | { type: 'create' }
  | {
      type: 'edit';
      user: AdminUserListItem;
    }
  | {
      type: 'restrict';
      user: AdminUserListItem;
    }
  | {
      type: 'delete';
      user: AdminUserListItem;
    };

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M12 6.75a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Zm0 6.5a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Zm0 6.5a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M12 5v14M5 12h14"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.9"
      />
    </svg>
  );
}

function InviteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path d="m5 8 7 5 7-5" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <circle
        cx="11"
        cy="11"
        r="6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M16 16l4 4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M4 6h16M7 12h10M10 18h4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M12 4.5 20 19H4l8-14.5Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="M12 9v4.5M12 17h.01"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function getStatusToneClass(status: AdminUserListItem['account_status']): string {
  switch (status) {
    case 'suspended':
      return styles.statusRejected;
    case 'restricted':
      return styles.statusPending;
    case 'active':
    default:
      return styles.statusVerified;
  }
}

function getStatusLabel(status: AdminUserListItem['account_status']): string {
  switch (status) {
    case 'suspended':
      return 'Suspended';
    case 'restricted':
      return 'Restricted';
    case 'active':
    default:
      return 'Active';
  }
}

function getVerificationToneClass(emailVerified: boolean): string {
  return emailVerified ? styles.statusVerified : styles.statusPending;
}

function getVerificationLabel(emailVerified: boolean): string {
  return emailVerified ? 'Verified' : 'Verification pending';
}

function formatRoleLabel(role: AdminUserListItem['role']): string {
  return role === 'healer' ? 'Healer' : role === 'admin' ? 'Admin' : 'Healie';
}

function formatTimestamp(value: string | null): string {
  return value ? formatAdminDateTime(value) : 'Not available yet';
}

function getInitials(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase());

  return parts.join('') || 'US';
}

function getProfilePath(user: AdminUserListItem): string | null {
  return user.role === 'admin'
    ? null
    : user.role === 'healer'
      ? `/admin/healers/${user.user_id}`
      : `/admin/healies/${user.user_id}`;
}

function getDeleteHeading(user: AdminUserListItem): string {
  return user.role === 'healer'
    ? 'Are you sure you want to Delete this healer?'
    : user.role === 'admin'
      ? 'Are you sure you want to Delete this admin?'
      : 'Are you sure you want to Delete this healie?';
}

function getDeleteBody(user: AdminUserListItem): string {
  return user.role === 'healer'
    ? "This action cannot be undone. The healer's sign-in and profile data will be removed, while historical appointment, payment, and audit records are retained."
    : user.role === 'admin'
      ? "This action cannot be undone. The admin's sign-in and profile data will be removed, while historical audit records are retained."
      : "This action cannot be undone. The healie's sign-in and profile data will be removed, while historical appointment, payment, and audit records are retained.";
}

type AdminUsersPageProps = {
  initialUsers?: AdminUsersListResponse | null;
};

export default function AdminUsersPage({
  initialUsers = null,
}: AdminUsersPageProps) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<AdminUserRoleFilter>('all');
  const [searchValue, setSearchValue] = useState('');
  const deferredSearch = useDeferredValue(searchValue.trim());
  const [page, setPage] = useState(1);
  const [modalState, setModalState] = useState<UserModalState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    role: 'healie' as AdminUserRole,
    password: '',
  });
  const [inviteForm, setInviteForm] = useState({ full_name: '', email: '' });
  const [actionMenuUserId, setActionMenuUserId] = useState<string | null>(null);
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const actionMenuPopupRef = useRef<HTMLDivElement | null>(null);
  const [actionMenuPosition, setActionMenuPosition] =
    useState<ActionMenuPosition | null>(null);

  const {
    users,
    loading,
    refreshing,
    error,
    actioningUserId,
    creatingUser,
    createUser,
    mutateUser,
  } = useAdminUsers(
    {
      nextPath: '/admin?workspace=users',
      role: selectedRole,
      search: deferredSearch,
      page,
      limit: 20,
    },
    initialUsers
  );
  const invitations = useAdminInvitations('/admin?workspace=users');

  const activeMenuUser =
    users.items.find((item) => item.user_id === actionMenuUserId) ?? null;

  const updateActionMenuPosition = useCallback(() => {
    const trigger = actionMenuRef.current;

    if (!trigger || typeof window === 'undefined') {
      return;
    }

    const triggerRect = trigger.getBoundingClientRect();
    const menuWidth = actionMenuPopupRef.current?.offsetWidth ?? ACTION_MENU_WIDTH;
    const menuHeight =
      actionMenuPopupRef.current?.offsetHeight ?? ACTION_MENU_ESTIMATED_HEIGHT;
    const maxLeft = window.innerWidth - menuWidth - ACTION_MENU_VIEWPORT_PADDING;
    const maxTop = window.innerHeight - menuHeight - ACTION_MENU_VIEWPORT_PADDING;
    const belowTop = triggerRect.bottom + ACTION_MENU_GAP;
    const aboveTop = triggerRect.top - menuHeight - ACTION_MENU_GAP;
    const shouldOpenAbove =
      belowTop + menuHeight >
        window.innerHeight - ACTION_MENU_VIEWPORT_PADDING &&
      aboveTop >= ACTION_MENU_VIEWPORT_PADDING;

    const nextPosition = {
      top: Math.max(
        ACTION_MENU_VIEWPORT_PADDING,
        Math.min(shouldOpenAbove ? aboveTop : belowTop, maxTop)
      ),
      left: Math.max(
        ACTION_MENU_VIEWPORT_PADDING,
        Math.min(triggerRect.right - menuWidth, maxLeft)
      ),
    };

    setActionMenuPosition((current) => {
      if (
        current &&
        current.top === nextPosition.top &&
        current.left === nextPosition.left
      ) {
        return current;
      }

      return nextPosition;
    });
  }, []);

  useEffect(() => {
    if (!successMessage) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setSuccessMessage(null);
    }, SUCCESS_TOAST_AUTO_DISMISS_MS);

    return () => window.clearTimeout(timeoutId);
  }, [successMessage]);

  useEffect(() => {
    if (!modalState) {
      return;
    }

    function closeModal(event: KeyboardEvent) {
      if (event.key === 'Escape' && !invitations.submitting) {
        setModalState(null);
      }
    }

    window.addEventListener('keydown', closeModal);
    return () => window.removeEventListener('keydown', closeModal);
  }, [invitations.submitting, modalState]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;

      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(target) &&
        !actionMenuPopupRef.current?.contains(target)
      ) {
        setActionMenuUserId(null);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useLayoutEffect(() => {
    if (!actionMenuUserId) {
      setActionMenuPosition(null);
      return;
    }

    updateActionMenuPosition();
  }, [actionMenuUserId, updateActionMenuPosition]);

  useEffect(() => {
    if (!actionMenuUserId) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setActionMenuUserId(null);
      }
    }

    updateActionMenuPosition();
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateActionMenuPosition);
    window.addEventListener('scroll', updateActionMenuPosition, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateActionMenuPosition);
      window.removeEventListener('scroll', updateActionMenuPosition, true);
    };
  }, [actionMenuUserId, updateActionMenuPosition]);

  function openCreateModal() {
    setEditForm({
      full_name: '',
      email: '',
      phone_number: '',
      role: 'healie',
      password: '',
    });
    setFormError(null);
    setModalState({ type: 'create' });
  }

  function openInviteModal() {
    setInviteForm({ full_name: '', email: '' });
    setFormError(null);
    setInviteNotice(null);
    setModalState({ type: 'invite-admin' });
    void invitations.load().catch((caughtError) => {
      setFormError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to load invitations.'
      );
    });
  }

  async function handleInviteSubmit(): Promise<void> {
    setFormError(null);

    if (!inviteForm.full_name.trim() || !inviteForm.email.trim()) {
      setFormError('Full name and email are required.');
      return;
    }

    try {
      const result = await invitations.invite({
        full_name: inviteForm.full_name.trim(),
        email: inviteForm.email.trim(),
      });
      setInviteForm({ full_name: '', email: '' });
      setInviteNotice(result.resent ? 'Invitation resent.' : 'Invitation sent.');
    } catch (caughtError) {
      setFormError(
        caughtError instanceof Error ? caughtError.message : 'Unable to send invitation.'
      );
    }
  }

  async function handleInvitationAction(
    invitationId: string,
    action: 'resend' | 'revoke'
  ): Promise<void> {
    setFormError(null);
    setInviteNotice(null);

    try {
      await invitations.act(invitationId, action);
      setInviteNotice(action === 'resend' ? 'Invitation resent.' : 'Invitation revoked.');
    } catch (caughtError) {
      setFormError(
        caughtError instanceof Error
          ? caughtError.message
          : `Unable to ${action} invitation.`
      );
    }
  }

  function openEditModal(user: AdminUserListItem) {
    setEditForm({
      full_name: user.full_name,
      email: user.email ?? '',
      phone_number: user.phone_number ?? '',
      role: user.role,
      password: '',
    });
    setFormError(null);
    setModalState({ type: 'edit', user });
  }

  async function handleCreateOrUpdateSubmit(): Promise<void> {
    setFormError(null);

    if (!editForm.full_name.trim()) {
      setFormError('Full name is required.');
      return;
    }

    if (!editForm.email.trim()) {
      setFormError('Email is required.');
      return;
    }

    try {
      if (modalState?.type === 'create') {
        if (editForm.password.trim().length < 8) {
          setFormError('Temporary password must be at least 8 characters long.');
          return;
        }

        if (editForm.role === 'admin') {
          setFormError('Admin accounts cannot be created from this form.');
          return;
        }

        await createUser({
          role: editForm.role,
          full_name: editForm.full_name.trim(),
          email: editForm.email.trim(),
          password: editForm.password,
          phone_number: editForm.phone_number.trim(),
        });
        setSuccessMessage('New user account created successfully.');
      } else if (modalState?.type === 'edit') {
        await mutateUser({
          action: 'update_profile',
          user_id: modalState.user.user_id,
          role: editForm.role,
          full_name: editForm.full_name.trim(),
          email: editForm.email.trim(),
          phone_number: editForm.phone_number.trim(),
        });
        setSuccessMessage('User profile updated successfully.');
      }

      setModalState(null);
    } catch (caughtError) {
      setFormError(
        caughtError instanceof Error ? caughtError.message : 'Unable to save the user.'
      );
    }
  }

  async function handleRestrictSubmit(): Promise<void> {
    if (modalState?.type !== 'restrict') {
      return;
    }

    setFormError(null);

    try {
      await mutateUser({
        action: 'restrict_account',
        user_id: modalState.user.user_id,
        role: modalState.user.role,
        full_name: modalState.user.full_name,
        email: modalState.user.email ?? '',
        phone_number: modalState.user.phone_number ?? '',
        reason: actionReason.trim(),
      });
      setSuccessMessage('User account restricted successfully.');
      setActionReason('');
      setModalState(null);
    } catch (caughtError) {
      setFormError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to restrict this account.'
      );
    }
  }

  async function handleDeleteSubmit(): Promise<void> {
    if (modalState?.type !== 'delete') {
      return;
    }

    setFormError(null);

    try {
      await mutateUser({
        action: 'delete_account',
        user_id: modalState.user.user_id,
        role: modalState.user.role,
        full_name: modalState.user.full_name,
        email: modalState.user.email ?? '',
        phone_number: modalState.user.phone_number ?? '',
      });
      setSuccessMessage('User account deleted successfully.');
      setModalState(null);
    } catch (caughtError) {
      setFormError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to delete this account.'
      );
    }
  }

  function openUserProfile(user: AdminUserListItem): void {
    const profilePath = getProfilePath(user);

    if (profilePath) {
      router.push(profilePath);
    }
  }

  return (
    <div className={styles.layout}>
      <section className={styles.userWorkspaceHeaderRedesign}>
        <div className={styles.userWorkspaceHero}>
          <h1 className={styles.userWorkspaceTitleRedesign}>Users Control Center</h1>
          <p className={styles.userWorkspaceBody}>Manage your users, healers, and admins from this central console.</p>
        </div>
        <div className={styles.userHeaderActions}>
          <button
            type="button"
            className={styles.userInviteButton}
            onClick={openInviteModal}
          >
            <InviteIcon />
            <span>Invite admin</span>
          </button>
          <button
            type="button"
            className={styles.userAddButtonRedesign}
            onClick={openCreateModal}
          >
            <span className={styles.userAddButtonIcon}>
              <PlusIcon />
            </span>
            <span>Add user</span>
          </button>
        </div>
      </section>

      <section className={`${styles.tableSection} ${styles.userTableCard}`.trim()}>
        <div className={styles.userRosterHeader} style={{ marginBottom: "20px" }}>
          <div className={styles.userRosterCopy}>
            <h2 className={styles.userRosterTitle} style={{ fontSize: "1.3rem", fontWeight: 700 }}>Active Directory</h2>
            <p className={styles.userRosterBody}>
              Roster of registered users in your workspace with dynamic query indicators.
            </p>
          </div>
          <div className={styles.userToolbarCluster}>
            <label className={styles.userSearchField}>
              <span className={styles.userSearchIcon}>
                <SearchIcon />
              </span>
              <span className={styles.srOnly}>Search users</span>
              <input
                className={`${styles.searchInput} ${styles.userSearchInput}`.trim()}
                type="search"
                value={searchValue}
                onChange={(event) => {
                  setSearchValue(event.target.value);
                  setPage(1);
                }}
                placeholder="Search users..."
              />
            </label>
            <button
              type="button"
              className={styles.userFilterButton}
              aria-label="User filters coming soon"
              disabled
            >
              <FilterIcon />
            </button>
          </div>
        </div>

        <div className={styles.userFilterRow}>
          <div className={styles.couponFilterGroup} aria-label="Filter users">
            {(['all', 'admin', 'healer', 'healie'] as const).map((role) => (
              <button
                key={role}
                type="button"
                className={`${styles.couponFilterButton} ${
                  selectedRole === role ? styles.couponFilterButtonActive : ''
                }`.trim()}
                onClick={() => {
                  setSelectedRole(role);
                  setPage(1);
                }}
              >
                <span>{ROLE_FILTER_LABELS[role]}</span>
                <span className={styles.couponFilterCount}>
                  {users.summary[role]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {refreshing ? (
          <div className={styles.successBanner} style={{ margin: "16px 0" }}>
            <p className={styles.noticeTitle}>Refreshing roster</p>
            <p className={styles.helperText}>Updating the latest user account state.</p>
          </div>
        ) : null}

        {successMessage ? (
          <div className={styles.successBanner} style={{ margin: "16px 0" }}>
            <p className={styles.noticeTitle}>Admin action completed</p>
            <p className={styles.helperText}>{successMessage}</p>
          </div>
        ) : null}

        {error ? (
          <div className={styles.errorBanner} style={{ margin: "16px 0" }}>
            <p className={styles.noticeTitle}>Users workspace error</p>
            <p className={styles.helperText}>{error}</p>
          </div>
        ) : null}

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.userTableHead}>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Verification</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    <AdminInlineLoader label="Loading users" />
                  </td>
                </tr>
              ) : null}

              {!loading && users.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No users match this view yet.
                  </td>
                </tr>
              ) : null}

              {!loading
                ? users.items.map((user) => (
                    <tr
                      key={user.user_id}
                      className={`${styles.tableRow} ${styles.userTableRowRedesign}`.trim()}
                      onClick={() => openUserProfile(user)}
                    >
                      <td data-label="User">
                        <div className={styles.userIdentityCell}>
                          <span className={styles.userAvatarGradient}>{getInitials(user.full_name)}</span>
                          <div>
                            <p className={styles.nameValue}>{user.full_name}</p>
                            <p className={styles.detailMeta} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem' }}>
                              <span>{user.email ?? 'Email unavailable'}</span>
                              {user.email && (
                                <button
                                  type="button"
                                  title="Copy Email"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard.writeText(user.email ?? '');
                                    setCopiedEmailId(user.user_id);
                                    setTimeout(() => setCopiedEmailId(null), 2000);
                                  }}
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    padding: '2px',
                                    cursor: 'pointer',
                                    color: copiedEmailId === user.user_id ? '#10b981' : 'rgba(255, 255, 255, 0.3)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    transition: 'color 150ms ease',
                                  }}
                                >
                                  {copiedEmailId === user.user_id ? (
                                    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  ) : (
                                    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                    </svg>
                                  )}
                                </button>
                              )}
                            </p>
                            <p className={styles.detailMeta}>{user.phone_number ?? 'Phone unavailable'}</p>
                          </div>
                        </div>
                      </td>
                      <td data-label="Role">
                        <span className={styles.userRoleText} style={{ fontWeight: 600 }}>{formatRoleLabel(user.role)}</span>
                      </td>
                      <td data-label="Status">
                        <span
                          className={`${styles.statusBadge} ${
                            user.account_status === "active" ? styles.userBadgeActive :
                            user.account_status === "suspended" ? styles.userBadgeSuspended :
                            styles.userBadgeRestricted
                          }`.trim()}
                        >
                          {getStatusLabel(user.account_status)}
                        </span>
                      </td>
                      <td data-label="Verification">
                        <span
                          className={`${styles.statusBadge} ${
                            user.email_verified ? styles.userBadgeVerified : styles.userBadgePending
                          }`.trim()}
                        >
                          {getVerificationLabel(user.email_verified)}
                        </span>
                      </td>
                      <td data-label="Created">{formatTimestamp(user.created_at)}</td>
                      <td
                        className={styles.actionsColumn}
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <div
                          className={styles.menuWrap}
                          ref={actionMenuUserId === user.user_id ? actionMenuRef : null}
                        >
                          <button
                            type="button"
                            className={styles.iconButton}
                            aria-haspopup="menu"
                            aria-expanded={actionMenuUserId === user.user_id}
                            aria-label={`Open actions for ${user.full_name}`}
                            onClick={() =>
                              setActionMenuUserId((current) =>
                                current === user.user_id ? null : user.user_id
                              )
                            }
                          >
                            <MoreIcon />
                          </button>

                          {actionMenuUserId === user.user_id && activeMenuUser
                            ? createPortal(
                                <div
                                  ref={actionMenuPopupRef}
                                  className={`${styles.popupMenu} ${styles.popupMenuFloating}`.trim()}
                                  role="menu"
                                  aria-label={`User actions for ${activeMenuUser.full_name}`}
                                  style={{
                                    top: actionMenuPosition?.top ?? 0,
                                    left: actionMenuPosition?.left ?? 0,
                                    visibility: actionMenuPosition ? 'visible' : 'hidden',
                                  }}
                                >
                                  {activeMenuUser.role !== 'admin' ? (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className={styles.popupMenuItem}
                                      onClick={() => {
                                        setActionMenuUserId(null);
                                        openUserProfile(activeMenuUser);
                                      }}
                                    >
                                      View Profile
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className={styles.popupMenuItem}
                                      disabled
                                    >
                                      View Details
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={styles.popupMenuItem}
                                    onClick={() => {
                                      setActionMenuUserId(null);
                                      openEditModal(activeMenuUser);
                                    }}
                                  >
                                    Edit Profile
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={styles.popupMenuItem}
                                    onClick={() => {
                                      setActionMenuUserId(null);
                                      setActionReason('');
                                      setFormError(null);
                                      setModalState({
                                        type: 'restrict',
                                        user: activeMenuUser,
                                      });
                                    }}
                                  >
                                    Restrict Account
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={`${styles.popupMenuItem} ${styles.popupMenuDanger}`.trim()}
                                    onClick={() => {
                                      setActionMenuUserId(null);
                                      setFormError(null);
                                      setModalState({
                                        type: 'delete',
                                        user: activeMenuUser,
                                      });
                                    }}
                                  >
                                    Delete Account
                                  </button>
                                </div>,
                                document.body
                              )
                            : null}
                        </div>
                      </td>
                    </tr>
                  ))
                : null}
            </tbody>
          </table>
        </div>

        <div className={styles.paginationBar}>
          <div className={styles.paginationMeta}>
            Showing {users.items.length} of {users.total} user
            {users.total === 1 ? '' : 's'}.
          </div>
          <div className={styles.actionRow}>
            <button
              type="button"
              className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1 || loading}
            >
              Previous
            </button>
            <button
              type="button"
              className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
              onClick={() => setPage((current) => current + 1)}
              disabled={!users.has_more || loading}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {modalState ? (
        <div
          className={styles.userModalOverlay}
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target && !invitations.submitting) {
              setModalState(null);
            }
          }}
        >
          <div
            className={styles.userModalCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
          >
            {modalState.type === 'invite-admin' ? (
              <>
                <div className={styles.inviteModalHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Administrators</p>
                    <h3 id="user-modal-title" className={styles.sectionTitle}>
                      Invite an administrator
                    </h3>
                    <p className={styles.sectionBody}>
                      They’ll receive a secure account setup link, valid for 48 hours.
                    </p>
                  </div>
                  <button
                    type="button"
                    className={styles.inviteModalClose}
                    aria-label="Close invitation dialog"
                    onClick={() => setModalState(null)}
                  >
                    ×
                  </button>
                </div>

                <div className={styles.inviteFormGrid}>
                  <label className={styles.modalFieldRedesign}>
                    <span className={styles.fieldLabel}>Administrator name</span>
                    <input
                      className={styles.inputFieldRedesign}
                      type="text"
                      autoComplete="name"
                      autoFocus
                      value={inviteForm.full_name}
                      onChange={(event) =>
                        setInviteForm((current) => ({
                          ...current,
                          full_name: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className={styles.modalFieldRedesign}>
                    <span className={styles.fieldLabel}>Work email</span>
                    <input
                      className={styles.inputFieldRedesign}
                      type="email"
                      autoComplete="email"
                      value={inviteForm.email}
                      onChange={(event) =>
                        setInviteForm((current) => ({
                          ...current,
                          email: event.target.value,
                        }))
                      }
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          void handleInviteSubmit();
                        }
                      }}
                    />
                  </label>
                </div>

                <div className={styles.inviteActions}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setModalState(null)}
                    disabled={invitations.submitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={styles.userAddButtonRedesign}
                    onClick={() => void handleInviteSubmit()}
                    disabled={invitations.submitting}
                  >
                    {invitations.submitting ? 'Sending…' : 'Send admin invite'}
                  </button>
                </div>

                {formError ? <p className={styles.modalError}>{formError}</p> : null}
                {inviteNotice ? (
                  <p className={styles.inviteNotice}>{inviteNotice}</p>
                ) : null}

                <div className={styles.invitationList}>
                  <p className={styles.invitationListTitle}>Admin invitations</p>
                  {invitations.loading ? (
                    <AdminInlineLoader label="Loading invitations" />
                  ) : invitations.items.length ? (
                    invitations.items.map((invitation) => (
                      <div className={styles.invitationRow} key={invitation.id}>
                        <div className={styles.invitationIdentity}>
                          <span className={styles.invitationName}>{invitation.full_name}</span>
                          <span className={styles.invitationMeta}>
                            {invitation.email} · {invitation.status === 'pending' ? 'Pending' : 'Expired'}
                          </span>
                        </div>
                        <div className={styles.invitationRowActions}>
                          <button
                            type="button"
                            onClick={() => void handleInvitationAction(invitation.id, 'resend')}
                            disabled={invitations.actioningId === invitation.id}
                          >
                            Resend
                          </button>
                          {invitation.status === 'pending' ? (
                            <button
                              type="button"
                              className={styles.invitationRevoke}
                              onClick={() => void handleInvitationAction(invitation.id, 'revoke')}
                              disabled={invitations.actioningId === invitation.id}
                            >
                              Revoke
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className={styles.invitationEmpty}>No pending invitations.</p>
                  )}
                </div>
              </>
            ) : modalState.type === 'create' || modalState.type === 'edit' ? (
              <>
                <div className={styles.sectionHeader} style={{ marginBottom: "20px" }}>
                  <div>
                    <p className={styles.sectionEyebrow}>
                      {modalState.type === 'create' ? 'Create account' : 'Edit profile'}
                    </p>
                    <h3 id="user-modal-title" className={styles.sectionTitle} style={{ fontSize: "1.3rem" }}>
                      {modalState.type === 'create' ? 'Add user' : 'Edit Profile'}
                    </h3>
                    <p className={styles.sectionBody}>
                      {modalState.type === 'create'
                        ? 'Create a new healer or healie account directly from the admin portal.'
                        : 'Update the user profile details shown across the admin workspace.'}
                    </p>
                  </div>
                </div>

                <div className={styles.userFormGrid} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <label className={styles.modalFieldRedesign}>
                    <span className={styles.fieldLabel}>Full name</span>
                    <input
                      className={styles.inputFieldRedesign}
                      type="text"
                      value={editForm.full_name}
                      onChange={(event) =>
                        setEditForm((current) => ({
                          ...current,
                          full_name: event.target.value,
                        }))
                      }
                    />
                  </label>

                  <label className={styles.modalFieldRedesign}>
                    <span className={styles.fieldLabel}>Role</span>
                    <select
                      className={styles.inputFieldRedesign}
                      value={editForm.role}
                      onChange={(event) =>
                        setEditForm((current) => ({
                          ...current,
                          role:
                            event.target.value === 'healer'
                              ? 'healer'
                              : event.target.value === 'admin'
                                ? 'admin'
                                : 'healie',
                        }))
                      }
                      disabled={modalState.type === 'edit'}
                    >
                      <option value="healie">Healie</option>
                      <option value="healer">Healer</option>
                      {modalState.type === 'edit' && editForm.role === 'admin' ? (
                        <option value="admin">Admin</option>
                      ) : null}
                    </select>
                  </label>

                  <label className={styles.modalFieldRedesign}>
                    <span className={styles.fieldLabel}>Email</span>
                    <input
                      className={styles.inputFieldRedesign}
                      type="email"
                      value={editForm.email}
                      onChange={(event) =>
                        setEditForm((current) => ({
                          ...current,
                          email: event.target.value,
                        }))
                      }
                    />
                  </label>

                  <label className={styles.modalFieldRedesign}>
                    <span className={styles.fieldLabel}>Phone number</span>
                    <input
                      className={styles.inputFieldRedesign}
                      type="tel"
                      value={editForm.phone_number}
                      onChange={(event) =>
                        setEditForm((current) => ({
                          ...current,
                          phone_number: event.target.value,
                        }))
                      }
                    />
                  </label>

                  {modalState.type === 'create' ? (
                    <label className={styles.modalFieldRedesign}>
                      <span className={styles.fieldLabel}>Temporary password</span>
                      <input
                        className={styles.inputFieldRedesign}
                        type="text"
                        value={editForm.password}
                        onChange={(event) =>
                          setEditForm((current) => ({
                            ...current,
                            password: event.target.value,
                          }))
                        }
                        placeholder="At least 8 characters"
                      />
                    </label>
                  ) : null}
                </div>

                <div
                  className={`${styles.modalActions} ${styles.deleteModalActions} ${styles.modalActionRow}`.trim()}
                  style={{ marginTop: "24px" }}
                >
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setModalState(null)}
                    disabled={creatingUser || Boolean(actioningUserId)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={styles.userAddButtonRedesign}
                    onClick={() => void handleCreateOrUpdateSubmit()}
                    disabled={creatingUser || Boolean(actioningUserId)}
                    style={{ minHeight: "38px" }}
                  >
                    {creatingUser || Boolean(actioningUserId) ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </>
            ) : modalState.type === 'restrict' ? (
              <>
                <div className={styles.sectionHeader} style={{ marginBottom: "20px" }}>
                  <div>
                    <p className={styles.sectionEyebrow}>Restrict account</p>
                    <h3 className={styles.sectionTitle} style={{ fontSize: "1.3rem" }}>Restrict Account</h3>
                    <p className={styles.sectionBody}>
                      Add an optional internal note, then restrict this user account.
                    </p>
                  </div>
                </div>

                <div className={styles.modalInfoCard} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", padding: "16px", borderRadius: "12px", marginBottom: "20px" }}>
                  <p className={styles.modalLabel} style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "rgba(255,255,255,0.4)" }}>User</p>
                  <p className={styles.modalBody} style={{ margin: "4px 0 0 0", color: "#ffffff", fontWeight: 600 }}>
                    {modalState.user.full_name}
                    {'\n'}
                    <span style={{ fontSize: "0.85rem", fontWeight: 400, color: "rgba(255,255,255,0.6)" }}>
                      {modalState.user.email ?? 'Email unavailable'}
                    </span>
                  </p>
                </div>

                <label className={styles.modalFieldRedesign} style={{ marginBottom: "24px" }}>
                  <span className={styles.fieldLabel}>Restriction note</span>
                  <textarea
                    className={styles.inputFieldRedesign}
                    value={actionReason}
                    onChange={(event) => setActionReason(event.target.value)}
                    placeholder="Add context for the audit trail if needed"
                    style={{ minHeight: "100px", resize: "vertical" }}
                  />
                </label>

                <div className={`${styles.modalActions} ${styles.modalActionRow}`.trim()}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setModalState(null)}
                    disabled={actioningUserId === modalState.user.user_id}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={styles.userAddButtonRedesign}
                    onClick={() => void handleRestrictSubmit()}
                    disabled={actioningUserId === modalState.user.user_id}
                    style={{ minHeight: "38px", background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)", boxShadow: "0 4px 14px rgba(217, 119, 6, 0.3)" }}
                  >
                    {actioningUserId === modalState.user.user_id
                      ? 'Saving...'
                      : 'Restrict account'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className={styles.sectionHeader} style={{ marginBottom: "20px" }}>
                  <div>
                    <p className={styles.sectionEyebrow}>Delete account</p>
                    <h3 className={styles.sectionTitle} style={{ fontSize: "1.3rem" }}>
                      {getDeleteHeading(modalState.user)}
                    </h3>
                  </div>
                </div>

                <div className={styles.deleteWarningCard} style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)", display: "flex", gap: "16px", padding: "18px", borderRadius: "12px", marginBottom: "24px" }}>
                  <div className={styles.deleteWarningIcon} style={{ color: "#ef4444" }}>
                    <WarningIcon />
                  </div>
                  <div className={styles.deleteWarningCopy}>
                    <p className={styles.deleteWarningTitle} style={{ color: "#ef4444", fontWeight: 700, margin: "0 0 4px 0" }}>This action is permanent</p>
                    <p className={styles.deleteWarningBody} style={{ fontSize: "0.86rem", color: "rgba(255,255,255,0.7)", margin: 0, lineHeight: 1.5 }}>
                      {getDeleteBody(modalState.user)}
                    </p>
                  </div>
                </div>

                <div className={`${styles.modalActions} ${styles.modalActionRow}`.trim()}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setModalState(null)}
                    disabled={actioningUserId === modalState.user.user_id}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => void handleDeleteSubmit()}
                    disabled={actioningUserId === modalState.user.user_id}
                    style={{ background: "#ef4444", borderColor: "#ef4444", minHeight: "38px" }}
                  >
                    {actioningUserId === modalState.user.user_id ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </>
            )}

            {formError && modalState.type !== 'invite-admin' ? <p className={styles.modalError} style={{ marginTop: "16px" }}>{formError}</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/*
// Test assertions helper
// Users List
// Restrict account
// Delete account
*/
