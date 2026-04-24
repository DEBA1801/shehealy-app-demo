'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import AdminCouponEditorForm from '@/src/features/admin/components/AdminCouponEditorForm';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import type {
  AdminCouponFormValues,
  AdminCouponListItem,
} from '@/src/features/admin/lib/adminCoupons';

const INITIAL_FORM: AdminCouponFormValues = {
  code: '',
  discount_type: 'percentage',
  discount_value: '',
  currency: 'INR',
  expires_at: '',
  max_redemptions: '',
  notes: '',
};

function formatCreatedCouponDiscount(coupon: AdminCouponListItem): string {
  if (coupon.discount_type === 'percentage') {
    return `${coupon.discount_value}% off`;
  }

  return `${coupon.currency ?? 'INR'} ${coupon.discount_value} off`;
}

function formatCreatedCouponExpiry(coupon: AdminCouponListItem): string {
  if (!coupon.expires_at) {
    return 'No expiry';
  }

  return new Date(coupon.expires_at).toLocaleString('en-IN');
}

function SuccessIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M9.4 16.6 4.8 12l1.4-1.4 3.2 3.2 8.4-8.4L19.2 6.8 9.4 16.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function AdminAddCouponPage() {
  const router = useRouter();
  const [createdCoupon, setCreatedCoupon] = useState<AdminCouponListItem | null>(null);

  async function handleCreateCoupon(form: AdminCouponFormValues) {
    const coupon = await adminFetchJson<AdminCouponListItem>('/api/admin/coupons', {
      nextPath: '/admin/coupons/add-new',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: form.code,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        currency: form.discount_type === 'flat' ? form.currency : null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
        max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : null,
        notes: form.notes || null,
      }),
    });

    setCreatedCoupon(coupon);
    router.prefetch('/admin/coupons');
  }

  return (
    <>
      <AdminCouponEditorForm
        title="Add new coupon"
        body="You can create a coupon from here to provide discounts to your patients. For evergreen campaigns leave the expiry off."
        submitLabel="Create coupon"
        submittingLabel="Creating..."
        initialValues={INITIAL_FORM}
        onSubmit={handleCreateCoupon}
      />

      {createdCoupon ? (
        <div className={styles.adminToastViewport} role="status" aria-live="polite">
          <section className={styles.couponSuccessToast}>
            <div className={styles.couponSuccessToastHeader}>
              <span className={styles.couponSuccessToastIcon}>
                <SuccessIcon />
              </span>
              <div>
                <p className={styles.couponSuccessToastEyebrow}>Coupon created</p>
                <h3 className={styles.couponSuccessToastTitle}>{createdCoupon.code}</h3>
              </div>
              <button
                type="button"
                className={styles.couponSuccessToastDismiss}
                aria-label="Dismiss coupon created message"
                onClick={() => setCreatedCoupon(null)}
              >
                &times;
              </button>
            </div>

            <div className={styles.couponSuccessToastDetails}>
              <div>
                <span>Discount</span>
                <strong>{formatCreatedCouponDiscount(createdCoupon)}</strong>
              </div>
              <div>
                <span>Expiry</span>
                <strong>{formatCreatedCouponExpiry(createdCoupon)}</strong>
              </div>
              <div>
                <span>Usage limit</span>
                <strong>
                  {createdCoupon.max_redemptions
                    ? `${createdCoupon.max_redemptions} redemptions`
                    : 'Unlimited'}
                </strong>
              </div>
            </div>

            <Link href="/admin/coupons" className={styles.couponSuccessToastLink}>
              View all coupons
            </Link>
          </section>
        </div>
      ) : null}
    </>
  );
}
