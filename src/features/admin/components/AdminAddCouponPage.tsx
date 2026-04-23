'use client';

import { useRouter } from 'next/navigation';

import AdminCouponEditorForm from '@/src/features/admin/components/AdminCouponEditorForm';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type { AdminCouponFormValues } from '@/src/features/admin/lib/adminCoupons';

const INITIAL_FORM: AdminCouponFormValues = {
  code: '',
  discount_type: 'percentage',
  discount_value: '',
  currency: 'INR',
  expires_at: '',
  max_redemptions: '',
  notes: '',
};

export default function AdminAddCouponPage() {
  const router = useRouter();

  async function handleCreateCoupon(form: AdminCouponFormValues) {
    await adminFetchJson('/api/admin/coupons', {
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

    router.push('/admin/coupons');
  }

  return (
    <AdminCouponEditorForm
      title="Add new coupon"
      body="Create a fresh coupon code, define its discount shape, and set optional expiry or redemption limits before it becomes available in booking."
      submitLabel="Create coupon"
      submittingLabel="Creating..."
      initialValues={INITIAL_FORM}
      onSubmit={handleCreateCoupon}
    />
  );
}
