'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import AdminInlineLoader from '@/src/features/admin/components/AdminInlineLoader';
import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  filterAdminCouponsByStatus,
  getAdminCouponStatusActionLabel,
  getAdminCouponStatusLabel,
  type AdminCouponListItem,
  type AdminCouponStatusFilter,
} from '@/src/features/admin/lib/adminCoupons';

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M6.75 12a1.25 1.25 0 1 0-2.5 0 1.25 1.25 0 0 0 2.5 0Zm6.5 0a1.25 1.25 0 1 0-2.5 0 1.25 1.25 0 0 0 2.5 0Zm6.5 0a1.25 1.25 0 1 0-2.5 0 1.25 1.25 0 0 0 2.5 0Z"
        fill="currentColor"
      />
    </svg>
  );
}

function formatCouponValue(item: AdminCouponListItem): string {
  if (item.discount_type === 'percentage') {
    return `${item.discount_value}% off`;
  }

  return `${item.currency ?? 'INR'} ${item.discount_value} off`;
}

export default function AdminCouponsPage() {
  const [items, setItems] = useState<AdminCouponListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<AdminCouponStatusFilter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actioningCouponId, setActioningCouponId] = useState<string | null>(null);
  const [actionMenuCouponId, setActionMenuCouponId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const visibleItems = useMemo(
    () => filterAdminCouponsByStatus(items, statusFilter),
    [items, statusFilter]
  );
  const activeCount = useMemo(
    () => items.filter((item) => item.status === 'active').length,
    [items]
  );
  const deletedCount = items.length - activeCount;
  const statusFilters: Array<{
    value: AdminCouponStatusFilter;
    label: string;
    count: number;
  }> = [
    { value: 'all', label: 'All', count: items.length },
    { value: 'active', label: 'Active', count: activeCount },
    { value: 'deleted', label: 'Deleted', count: deletedCount },
  ];

  async function loadCoupons() {
    const data = await adminFetchJson<{ items: AdminCouponListItem[] }>('/api/admin/coupons', {
      nextPath: '/admin/coupons',
      method: 'GET',
    });

    setItems(Array.isArray(data.items) ? data.items : []);
  }

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        await loadCoupons();
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error ? caughtError.message : 'Failed to load coupons.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;

      if (actionMenuRef.current && !actionMenuRef.current.contains(target)) {
        setActionMenuCouponId(null);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function handleRetireCoupon(couponId: string) {
    setActioningCouponId(couponId);
    setError(null);

    try {
      setActionMenuCouponId(null);
      await adminFetchJson('/api/admin/coupons', {
        nextPath: '/admin/coupons',
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coupon_id: couponId, action: 'retire' }),
      });
      await loadCoupons();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : 'Failed to delete coupon.'
      );
    } finally {
      setActioningCouponId(null);
    }
  }

  async function handleRestoreCoupon(couponId: string) {
    setActioningCouponId(couponId);
    setError(null);

    try {
      setActionMenuCouponId(null);
      await adminFetchJson('/api/admin/coupons', {
        nextPath: '/admin/coupons',
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coupon_id: couponId, action: 'restore' }),
      });
      await loadCoupons();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : 'Failed to restore coupon.'
      );
    } finally {
      setActioningCouponId(null);
    }
  }

  return (
    <div className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Revenue operations</p>
            <h2 className={styles.sectionTitle}>Discount coupons</h2>
            <p className={styles.sectionBody}>
              Review active and deleted coupon codes, monitor redemption counts, and
              delete codes that should stop validating for new bookings.
            </p>
          </div>
        </div>

        {error ? (
          <div className={styles.errorBanner}>
            <p className={styles.noticeTitle}>Coupons workspace error</p>
            <p className={styles.helperText}>{error}</p>
          </div>
        ) : null}
      </section>

      <section className={`${styles.tableSection} ${styles.couponsTableSection}`.trim()}>
        <div className={styles.couponTableHeader}>
          <div>
            <p className={styles.tableTotalLabel}>Total coupons</p>
            <p className={styles.tableTotalValue}>{loading ? '...' : items.length}</p>
          </div>

          <div className={styles.couponFilterGroup} aria-label="Filter coupons by status">
            {statusFilters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className={`${styles.couponFilterButton} ${
                  statusFilter === filter.value ? styles.couponFilterButtonActive : ''
                }`.trim()}
                aria-pressed={statusFilter === filter.value}
                onClick={() => setStatusFilter(filter.value)}
              >
                <span>{filter.label}</span>
                <span className={styles.couponFilterCount}>
                  {loading ? '...' : filter.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className={`${styles.tableWrap} ${styles.couponsTableWrap}`.trim()}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Usage</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    <AdminInlineLoader label="Loading coupons" />
                  </td>
                </tr>
              ) : null}

              {!loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No coupons yet. Use the Add new screen to create the first one.
                  </td>
                </tr>
              ) : null}

              {!loading && items.length > 0 && visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No coupons match the selected status filter.
                  </td>
                </tr>
              ) : null}

              {!loading
                ? visibleItems.map((item) => (
                  <tr key={item.id} className={styles.tableRow}>
                    <td data-label="Code">
                      <p className={styles.nameValue}>{item.code}</p>
                      <p className={styles.detailMeta}>
                        Created {new Date(item.created_at).toLocaleString('en-IN')}
                      </p>
                    </td>
                    <td data-label="Discount">
                      <p className={styles.nameValue}>{formatCouponValue(item)}</p>
                      <p className={styles.detailMeta}>
                        {item.discount_type === 'percentage'
                          ? 'Percentage coupon'
                          : `Flat coupon in ${item.currency ?? 'INR'}`}
                      </p>
                    </td>
                    <td data-label="Usage">
                      <p className={styles.nameValue}>
                        {item.redemption_count} redemption
                        {item.redemption_count === 1 ? '' : 's'}
                      </p>
                      <p className={styles.detailMeta}>
                        {item.max_redemptions
                          ? `Cap ${item.max_redemptions}`
                          : 'Unlimited'}
                      </p>
                    </td>
                    <td data-label="Expires">
                      <p className={styles.nameValue}>
                        {item.expires_at
                          ? new Date(item.expires_at).toLocaleString('en-IN')
                          : 'No expiry'}
                      </p>
                    </td>
                    <td data-label="Status">
                      <div className={styles.statusCell}>
                        <span
                          className={`${styles.statusBadge} ${
                            item.status === 'retired'
                              ? styles.statusRejected
                              : styles.statusVerified
                          }`.trim()}
                        >
                          {getAdminCouponStatusLabel(item.status)}
                        </span>
                      </div>
                    </td>
                    <td data-label="Action">
                      <div
                        className={styles.menuWrap}
                        ref={actionMenuCouponId === item.id ? actionMenuRef : null}
                      >
                        <button
                          type="button"
                          className={styles.iconButton}
                          aria-haspopup="menu"
                          aria-expanded={actionMenuCouponId === item.id}
                          aria-label={`Open actions for coupon ${item.code}`}
                          onClick={() =>
                            setActionMenuCouponId((current) =>
                              current === item.id ? null : item.id
                            )
                          }
                        >
                          <MoreIcon />
                        </button>

                        {actionMenuCouponId === item.id ? (
                          <div
                            className={styles.popupMenu}
                            role="menu"
                            aria-label={`Coupon actions for ${item.code}`}
                          >
                            <Link
                              href={`/admin/coupons/${item.id}/edit`}
                              className={styles.popupMenuItem}
                              role="menuitem"
                              onClick={() => setActionMenuCouponId(null)}
                            >
                              Edit coupon
                            </Link>
                            {item.status === 'retired' ? (
                              <button
                                type="button"
                                role="menuitem"
                                className={styles.popupMenuItem}
                                disabled={actioningCouponId === item.id}
                                onClick={() => void handleRestoreCoupon(item.id)}
                              >
                                {actioningCouponId === item.id
                                  ? 'Restoring...'
                                  : getAdminCouponStatusActionLabel(item.status)}
                              </button>
                            ) : (
                              <button
                                type="button"
                                role="menuitem"
                                className={`${styles.popupMenuItem} ${styles.popupMenuDanger}`.trim()}
                                disabled={actioningCouponId === item.id}
                                onClick={() => void handleRetireCoupon(item.id)}
                              >
                                {actioningCouponId === item.id
                                  ? 'Deleting...'
                                  : getAdminCouponStatusActionLabel(item.status)}
                              </button>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
                : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
