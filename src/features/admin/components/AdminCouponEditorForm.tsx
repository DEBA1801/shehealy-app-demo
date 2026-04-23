'use client';

import { useEffect, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import type { AdminCouponFormValues } from '@/src/features/admin/lib/adminCoupons';

type AdminCouponEditorFormProps = {
  title: string;
  body: string;
  submitLabel: string;
  submittingLabel: string;
  initialValues: AdminCouponFormValues;
  codeReadOnly?: boolean;
  submitDisabled?: boolean;
  onSubmit: (values: AdminCouponFormValues) => Promise<void>;
};

export default function AdminCouponEditorForm({
  title,
  body,
  submitLabel,
  submittingLabel,
  initialValues,
  codeReadOnly = false,
  submitDisabled = false,
  onSubmit,
}: AdminCouponEditorFormProps) {
  const [form, setForm] = useState<AdminCouponFormValues>(initialValues);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(initialValues);
  }, [initialValues]);

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit(form);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : 'Failed to save coupon.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Revenue operations</p>
            <h2 className={styles.sectionTitle}>{title}</h2>
            <p className={styles.sectionBody}>{body}</p>
          </div>
        </div>

        <div className={styles.tableToolbar}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Coupon code</span>
            <input
              className={styles.searchInput}
              value={form.code}
              onChange={(event) =>
                setForm((current) => ({ ...current, code: event.target.value }))
              }
              placeholder="SPRING50"
              readOnly={codeReadOnly}
              disabled={codeReadOnly}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Discount type</span>
            <select
              className={styles.selectField}
              value={form.discount_type}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  discount_type: event.target.value as 'percentage' | 'flat',
                }))
              }
            >
              <option value="percentage">Percentage</option>
              <option value="flat">Flat amount</option>
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Discount value</span>
            <input
              className={styles.searchInput}
              type="number"
              min="1"
              value={form.discount_value}
              onChange={(event) =>
                setForm((current) => ({ ...current, discount_value: event.target.value }))
              }
              placeholder={form.discount_type === 'percentage' ? '10' : '250'}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Currency</span>
            <input
              className={styles.searchInput}
              value={form.currency}
              onChange={(event) =>
                setForm((current) => ({ ...current, currency: event.target.value }))
              }
              placeholder="INR"
              disabled={form.discount_type !== 'flat'}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Expires at</span>
            <input
              className={styles.searchInput}
              type="datetime-local"
              value={form.expires_at}
              onChange={(event) =>
                setForm((current) => ({ ...current, expires_at: event.target.value }))
              }
            />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Max redemptions</span>
            <input
              className={styles.searchInput}
              type="number"
              min="1"
              value={form.max_redemptions}
              onChange={(event) =>
                setForm((current) => ({ ...current, max_redemptions: event.target.value }))
              }
              placeholder="Unlimited"
            />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Notes</span>
            <textarea
              className={styles.textArea}
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
              placeholder="Optional admin context for the coupon."
            />
          </label>
        </div>

        <div className={styles.actionRow}>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={submitting || submitDisabled}
            onClick={() => void handleSubmit()}
          >
            {submitting ? submittingLabel : submitLabel}
          </button>
        </div>

        {error ? (
          <div className={styles.errorBanner}>
            <p className={styles.noticeTitle}>Coupon editor error</p>
            <p className={styles.helperText}>{error}</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
