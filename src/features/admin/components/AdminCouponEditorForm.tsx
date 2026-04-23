'use client';

import { useEffect, useMemo, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import {
  adminCouponExpiryStateFromFormValue,
  adminCouponExpiryValueFromState,
  buildAdminCouponCalendarCells,
  formatAdminCouponExpirySummary,
  getAdminCouponQuickExpirySelection,
  type AdminCouponFormValues,
  type AdminCouponQuickExpiryPreset,
} from '@/src/features/admin/lib/adminCoupons';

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

const WEEKDAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const TIME_PRESETS = ['09:00', '12:00', '18:00', '23:59'];

function shiftVisibleMonth(value: string, direction: -1 | 1): string {
  const [yearValue, monthValue] = value.split('-');
  const date = new Date(Number(yearValue), Number(monthValue) - 1 + direction, 1);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatDiscountSummary(form: AdminCouponFormValues): string {
  if (form.discount_type === 'percentage') {
    return `${form.discount_value || '0'}% off paid consultations`;
  }

  return `${(form.currency || 'INR').trim().toUpperCase()} ${form.discount_value || '0'} off paid consultations`;
}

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
  const [expiryState, setExpiryState] = useState(() =>
    adminCouponExpiryStateFromFormValue(initialValues.expires_at)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(initialValues);
    setExpiryState(adminCouponExpiryStateFromFormValue(initialValues.expires_at));
  }, [initialValues]);

  const todayDate = useMemo(() => {
    const today = new Date();

    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const calendarCells = useMemo(
    () =>
      buildAdminCouponCalendarCells({
        visibleMonth: expiryState.visibleMonth,
        selectedDate: expiryState.selectedDate,
        todayDate,
      }),
    [expiryState.selectedDate, expiryState.visibleMonth, todayDate]
  );

  const monthLabel = useMemo(() => {
    const [yearValue, monthValue] = expiryState.visibleMonth.split('-');

    return new Intl.DateTimeFormat('en-IN', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(Number(yearValue), Number(monthValue) - 1, 1));
  }, [expiryState.visibleMonth]);

  const preparedForm: AdminCouponFormValues = {
    ...form,
    expires_at: adminCouponExpiryValueFromState(expiryState),
  };
  const expirySummary = formatAdminCouponExpirySummary(expiryState);

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit(preparedForm);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : 'Failed to save coupon.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  function applyQuickPreset(preset: AdminCouponQuickExpiryPreset) {
    const quickSelection = getAdminCouponQuickExpirySelection({
      preset,
      nowDate: todayDate,
    });

    setExpiryState({
      expiryEnabled: true,
      selectedDate: quickSelection.selectedDate,
      selectedTime: quickSelection.selectedTime,
      visibleMonth: quickSelection.visibleMonth,
    });
  }

  function handleNoExpiryChange(checked: boolean) {
    setExpiryState((current) => ({
      ...current,
      expiryEnabled: !checked,
      selectedDate: checked ? '' : current.selectedDate || todayDate,
    }));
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

        <div className={styles.couponEditorShell}>
          <div className={styles.couponEditorMain}>
            <section className={styles.couponEditorHero}>
              <div className={styles.couponEditorHeroHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Coupon setup</p>
                  <h3 className={styles.sectionTitle}>Identity and discount</h3>
                </div>
              </div>

              <div className={styles.couponEditorGrid}>
                {codeReadOnly ? (
                  <div className={styles.couponIdentityBlock}>
                    <span className={styles.fieldLabel}>Coupon code</span>
                    <strong className={styles.couponIdentityValue}>
                      {form.code || 'Unavailable'}
                    </strong>
                  </div>
                ) : (
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Coupon code</span>
                    <input
                      className={styles.searchInput}
                      value={form.code}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, code: event.target.value }))
                      }
                      placeholder="SPRING50"
                    />
                  </label>
                )}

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
              </div>
            </section>

            <section className={styles.couponEditorStepCard}>
              <div className={styles.couponEditorStepHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Step 1</p>
                  <h3 className={styles.sectionTitle}>Choose date</h3>
                </div>

                <label className={styles.couponToggleRow}>
                  <input
                    type="checkbox"
                    checked={!expiryState.expiryEnabled}
                    onChange={(event) => handleNoExpiryChange(event.target.checked)}
                  />
                  <span className={styles.helperText}>No expiry</span>
                </label>
              </div>

              <div className={styles.couponQuickActionRow}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => applyQuickPreset('end_of_today')}
                >
                  End of today
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => applyQuickPreset('end_of_week')}
                >
                  End of week
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => applyQuickPreset('end_of_month')}
                >
                  End of month
                </button>
              </div>

              <div className={styles.couponCalendarCard}>
                <div className={styles.couponCalendarHeader}>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Show previous month"
                    onClick={() =>
                      setExpiryState((current) => ({
                        ...current,
                        visibleMonth: shiftVisibleMonth(current.visibleMonth, -1),
                      }))
                    }
                  >
                    <span aria-hidden="true">&larr;</span>
                  </button>

                  <p className={styles.itemTitle}>{monthLabel}</p>

                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Show next month"
                    onClick={() =>
                      setExpiryState((current) => ({
                        ...current,
                        visibleMonth: shiftVisibleMonth(current.visibleMonth, 1),
                      }))
                    }
                  >
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>

                <div className={styles.couponCalendarWeekHeader}>
                  {WEEKDAY_LABELS.map((label) => (
                    <span key={label} className={styles.couponCalendarWeekCell}>
                      {label}
                    </span>
                  ))}
                </div>

                <div className={styles.couponCalendarGrid}>
                  {calendarCells.map((cell) =>
                    cell.dateValue ? (
                      <button
                        key={cell.key}
                        type="button"
                        className={`${styles.couponCalendarDay} ${
                          cell.isSelected ? styles.couponCalendarDaySelected : ''
                        } ${cell.isToday ? styles.couponCalendarDayToday : ''}`.trim()}
                        aria-pressed={cell.isSelected}
                        onClick={() =>
                          setExpiryState((current) => ({
                            ...current,
                            expiryEnabled: true,
                            selectedDate: cell.dateValue ?? '',
                          }))
                        }
                      >
                        {cell.dayNumber}
                      </button>
                    ) : (
                      <div key={cell.key} className={styles.couponCalendarDayEmpty} />
                    )
                  )}
                </div>
              </div>
            </section>

            <section
              className={`${styles.couponEditorStepCard} ${
                !expiryState.expiryEnabled ? styles.couponEditorStepCardMuted : ''
              }`.trim()}
            >
              <div className={styles.couponEditorStepHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Step 2</p>
                  <h3 className={styles.sectionTitle}>Choose time</h3>
                </div>
              </div>

              <div className={styles.couponTimePresetGrid}>
                {TIME_PRESETS.map((timeValue) => (
                  <button
                    key={timeValue}
                    type="button"
                    className={`${styles.couponTimeChip} ${
                      expiryState.selectedTime === timeValue ? styles.couponTimeChipActive : ''
                    }`.trim()}
                    disabled={!expiryState.expiryEnabled}
                    onClick={() =>
                      setExpiryState((current) => ({ ...current, selectedTime: timeValue }))
                    }
                  >
                    {timeValue}
                  </button>
                ))}
              </div>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Exact time</span>
                <input
                  className={styles.searchInput}
                  type="time"
                  value={expiryState.selectedTime}
                  disabled={!expiryState.expiryEnabled}
                  onChange={(event) =>
                    setExpiryState((current) => ({ ...current, selectedTime: event.target.value }))
                  }
                />
              </label>
            </section>

            <section className={styles.couponEditorSecondaryGrid}>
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
            </section>
          </div>

          <aside className={styles.couponEditorSummaryCard}>
            <p className={styles.sectionEyebrow}>Summary</p>

            <div className={styles.couponSummaryList}>
              <div className={styles.couponSummaryRow}>
                <span className={styles.fieldLabel}>Discount</span>
                <span className={styles.helperText}>{formatDiscountSummary(form)}</span>
              </div>

              <div className={styles.couponSummaryRow}>
                <span className={styles.fieldLabel}>Expiry</span>
                <span className={styles.helperText}>{expirySummary}</span>
              </div>

              <div className={styles.couponSummaryRow}>
                <span className={styles.fieldLabel}>Usage limit</span>
                <span className={styles.helperText}>
                  {form.max_redemptions ? `${form.max_redemptions} total redemptions` : 'Unlimited'}
                </span>
              </div>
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
          </aside>
        </div>
      </section>
    </div>
  );
}
