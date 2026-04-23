'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import AdminCouponEditorForm from '@/src/features/admin/components/AdminCouponEditorForm';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  adminCouponFormValuesFromCoupon,
  type AdminCouponDetail,
  type AdminCouponFormValues,
} from '@/src/features/admin/lib/adminCoupons';

type AdminEditCouponPageProps = {
  couponId: string;
};

const EMPTY_FORM: AdminCouponFormValues = {
  code: '',
  discount_type: 'percentage',
  discount_value: '',
  currency: 'INR',
  expires_at: '',
  max_redemptions: '',
  notes: '',
};

export default function AdminEditCouponPage({
  couponId,
}: AdminEditCouponPageProps) {
  const router = useRouter();
  const [coupon, setCoupon] = useState<AdminCouponDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const data = await adminFetchJson<AdminCouponDetail>(
          `/api/admin/coupons/${encodeURIComponent(couponId)}`,
          {
            nextPath: `/admin/coupons/${couponId}/edit`,
            method: 'GET',
          }
        );

        if (!active) {
          return;
        }

        setCoupon(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error ? caughtError.message : 'Failed to load coupon.'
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
  }, [couponId]);

  async function handleUpdateCoupon(form: AdminCouponFormValues) {
    await adminFetchJson(`/api/admin/coupons/${encodeURIComponent(couponId)}`, {
      nextPath: `/admin/coupons/${couponId}/edit`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        currency: form.discount_type === 'flat' ? form.currency : null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
        max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : null,
        notes: form.notes || null,
      }),
    });

    router.push('/admin/coupons');
  }

  if (loading) {
    return (
      <AdminCouponEditorForm
        title="Edit coupon"
        body="Loading the coupon details so you can update its discount rules."
        submitLabel="Save changes"
        submittingLabel="Saving..."
        initialValues={EMPTY_FORM}
        codeReadOnly
        submitDisabled
        onSubmit={async () => {}}
      />
    );
  }

  if (!coupon) {
    return (
      <AdminCouponEditorForm
        title="Edit coupon"
        body={error ?? 'Coupon not found.'}
        submitLabel="Save changes"
        submittingLabel="Saving..."
        initialValues={EMPTY_FORM}
        codeReadOnly
        submitDisabled
        onSubmit={async () => {}}
      />
    );
  }

  return (
    <AdminCouponEditorForm
      title="Edit coupon"
      body="Adjust the discount rules or expiry schedule while keeping the original code and redemption history intact."
      submitLabel="Save changes"
      submittingLabel="Saving..."
      initialValues={adminCouponFormValuesFromCoupon(coupon)}
      codeReadOnly
      onSubmit={handleUpdateCoupon}
    />
  );
}
