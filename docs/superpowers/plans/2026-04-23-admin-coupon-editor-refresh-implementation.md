# Admin Coupon Editor Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refresh the admin coupon add/edit experience with a stronger layout and a two-step calendar-and-time expiry scheduler while preserving the existing create and update API payloads.

**Architecture:** Keep the add and edit routes on the same shared `AdminCouponEditorForm` component, but move the new date/time logic into pure helpers inside `src/features/admin/lib/adminCoupons.ts` so the calendar state, quick presets, and `expires_at` serialization stay testable. Rebuild the form into clear visual sections and add matching admin-shell styles in `AdminPortalPage.module.css`, borrowing the existing calendar language from the healer availability screen instead of adding a new UI dependency.

**Tech Stack:** Next.js App Router, TypeScript, React client components, CSS modules, node:test

---

## File Map

### Modify

- `src/features/admin/lib/adminCoupons.ts`
  Add pure helpers for editor expiry state hydration, month grid generation, quick presets, and payload serialization.
- `src/features/admin/lib/adminCoupons.test.ts`
  Add coverage for the new editor date/time helpers.
- `src/features/admin/components/AdminCouponEditorForm.tsx`
  Replace the flat toolbar form with the new hero + two-step expiry scheduler + summary layout.
- `src/features/admin/components/AdminPortalPage.module.css`
  Add coupons-editor-specific layout, card, calendar, time-chip, and summary styles.
- `src/features/admin/components/AdminAddCouponPage.tsx`
  Keep using the shared editor, but update the page body copy if the new structure needs tighter supporting text.
- `src/features/admin/components/AdminEditCouponPage.tsx`
  Keep using the shared editor, but update the page body copy if the new structure needs tighter supporting text.

### Test

- `src/features/admin/lib/adminCoupons.test.ts`

## Task 1: Add Testable Coupon Editor Date/Time Helpers

**Files:**
- Modify: `src/features/admin/lib/adminCoupons.ts`
- Test: `src/features/admin/lib/adminCoupons.test.ts`

- [ ] **Step 1: Write the failing helper tests**

Append to `src/features/admin/lib/adminCoupons.test.ts`:

```ts
const {
  adminCouponExpiryStateFromFormValue,
  adminCouponExpiryValueFromState,
  buildAdminCouponCalendarCells,
  getAdminCouponQuickExpirySelection,
} = await import('./adminCoupons.ts');

test('adminCouponExpiryStateFromFormValue hydrates date and time from a local form value', () => {
  assert.deepEqual(
    adminCouponExpiryStateFromFormValue('2026-05-01T16:00'),
    {
      expiryEnabled: true,
      selectedDate: '2026-05-01',
      selectedTime: '16:00',
      visibleMonth: '2026-05',
    }
  );
});

test('adminCouponExpiryValueFromState clears expires_at when no expiry is enabled', () => {
  assert.equal(
    adminCouponExpiryValueFromState({
      expiryEnabled: false,
      selectedDate: '2026-05-01',
      selectedTime: '23:59',
    }),
    ''
  );
});

test('buildAdminCouponCalendarCells marks the selected day in the visible month grid', () => {
  const cells = buildAdminCouponCalendarCells({
    visibleMonth: '2026-04',
    selectedDate: '2026-04-23',
    todayDate: '2026-04-10',
  });

  const selectedCell = cells.find((cell) => cell.dateValue === '2026-04-23');

  assert.equal(cells.length, 35);
  assert.deepEqual(selectedCell, {
    key: '2026-04-23',
    dateValue: '2026-04-23',
    dayNumber: 23,
    isCurrentMonth: true,
    isSelected: true,
    isToday: false,
  });
});

test('getAdminCouponQuickExpirySelection returns end-of-month date and time', () => {
  assert.deepEqual(
    getAdminCouponQuickExpirySelection({
      preset: 'end_of_month',
      nowDate: '2026-04-23',
    }),
    {
      selectedDate: '2026-04-30',
      selectedTime: '23:59',
      visibleMonth: '2026-04',
    }
  );
});
```

- [ ] **Step 2: Run the admin coupon tests to verify the new exports are missing**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`

Expected: FAIL with missing export errors for the new helper functions.

- [ ] **Step 3: Add the expiry editor helper types and implementations**

In `src/features/admin/lib/adminCoupons.ts`, add:

```ts
export type AdminCouponExpiryState = {
  expiryEnabled: boolean;
  selectedDate: string;
  selectedTime: string;
  visibleMonth: string;
};

export type AdminCouponCalendarCell = {
  key: string;
  dateValue: string | null;
  dayNumber: number | null;
  isCurrentMonth: boolean;
  isSelected: boolean;
  isToday: boolean;
};

export type AdminCouponQuickExpiryPreset =
  | 'end_of_today'
  | 'end_of_week'
  | 'end_of_month';

function toVisibleMonth(value: string): string {
  return value.slice(0, 7);
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function adminCouponExpiryStateFromFormValue(
  expiresAt: string
): AdminCouponExpiryState {
  if (!expiresAt) {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');

    return {
      expiryEnabled: false,
      selectedDate: '',
      selectedTime: '23:59',
      visibleMonth: `${year}-${month}`,
    };
  }

  return {
    expiryEnabled: true,
    selectedDate: expiresAt.slice(0, 10),
    selectedTime: expiresAt.slice(11, 16) || '23:59',
    visibleMonth: toVisibleMonth(expiresAt),
  };
}

export function adminCouponExpiryValueFromState(
  state: Pick<AdminCouponExpiryState, 'expiryEnabled' | 'selectedDate' | 'selectedTime'>
): string {
  if (!state.expiryEnabled || !state.selectedDate) {
    return '';
  }

  return `${state.selectedDate}T${state.selectedTime || '23:59'}`;
}

export function buildAdminCouponCalendarCells(params: {
  visibleMonth: string;
  selectedDate: string;
  todayDate: string;
}): AdminCouponCalendarCell[] {
  const [yearValue, monthValue] = params.visibleMonth.split('-');
  const year = Number(yearValue);
  const monthIndex = Number(monthValue) - 1;
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const totalDays = daysInMonth(year, monthIndex);
  const cells: AdminCouponCalendarCell[] = [];

  for (let index = 0; index < firstDay; index += 1) {
    cells.push({
      key: `empty-${index}`,
      dateValue: null,
      dayNumber: null,
      isCurrentMonth: false,
      isSelected: false,
      isToday: false,
    });
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const dateValue = `${params.visibleMonth}-${String(day).padStart(2, '0')}`;
    cells.push({
      key: dateValue,
      dateValue,
      dayNumber: day,
      isCurrentMonth: true,
      isSelected: dateValue === params.selectedDate,
      isToday: dateValue === params.todayDate,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      key: `empty-tail-${cells.length}`,
      dateValue: null,
      dayNumber: null,
      isCurrentMonth: false,
      isSelected: false,
      isToday: false,
    });
  }

  return cells;
}

export function getAdminCouponQuickExpirySelection(params: {
  preset: AdminCouponQuickExpiryPreset;
  nowDate: string;
}): Pick<AdminCouponExpiryState, 'selectedDate' | 'selectedTime' | 'visibleMonth'> {
  const [yearValue, monthValue, dayValue] = params.nowDate.split('-');
  const year = Number(yearValue);
  const monthIndex = Number(monthValue) - 1;
  const day = Number(dayValue);
  const baseDate = new Date(year, monthIndex, day);

  if (params.preset === 'end_of_today') {
    return {
      selectedDate: params.nowDate,
      selectedTime: '23:59',
      visibleMonth: toVisibleMonth(params.nowDate),
    };
  }

  if (params.preset === 'end_of_week') {
    const offset = 6 - baseDate.getDay();
    const target = new Date(year, monthIndex, day + offset);
    const targetMonth = String(target.getMonth() + 1).padStart(2, '0');
    const targetDay = String(target.getDate()).padStart(2, '0');

    return {
      selectedDate: `${target.getFullYear()}-${targetMonth}-${targetDay}`,
      selectedTime: '23:59',
      visibleMonth: `${target.getFullYear()}-${targetMonth}`,
    };
  }

  const targetDay = String(daysInMonth(year, monthIndex)).padStart(2, '0');
  return {
    selectedDate: `${yearValue}-${monthValue}-${targetDay}`,
    selectedTime: '23:59',
    visibleMonth: `${yearValue}-${monthValue}`,
  };
}
```

- [ ] **Step 4: Re-run the admin coupon tests**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`

Expected: PASS with the new helper tests green.

- [ ] **Step 5: Commit the helper foundation**

```bash
git add src/features/admin/lib/adminCoupons.ts src/features/admin/lib/adminCoupons.test.ts
git commit -m "feat: add coupon editor scheduling helpers"
```

## Task 2: Rebuild The Shared Coupon Editor Form Around The New Layout

**Files:**
- Modify: `src/features/admin/components/AdminCouponEditorForm.tsx`
- Modify: `src/features/admin/lib/adminCoupons.ts`
- Test: `src/features/admin/lib/adminCoupons.test.ts`

- [ ] **Step 1: Add a small formatting test for the live expiry summary**

Append to `src/features/admin/lib/adminCoupons.test.ts`:

```ts
const { formatAdminCouponExpirySummary } = await import('./adminCoupons.ts');

test('formatAdminCouponExpirySummary returns a readable expiry sentence', () => {
  assert.equal(
    formatAdminCouponExpirySummary({
      expiryEnabled: true,
      selectedDate: '2026-04-23',
      selectedTime: '23:59',
    }),
    'Expires on 23 Apr 2026 at 11:59 PM'
  );
});
```

- [ ] **Step 2: Run the test to confirm the summary helper is still missing**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`

Expected: FAIL with a missing export error for `formatAdminCouponExpirySummary`.

- [ ] **Step 3: Add the summary formatter used by the new editor UI**

In `src/features/admin/lib/adminCoupons.ts`, add:

```ts
export function formatAdminCouponExpirySummary(params: {
  expiryEnabled: boolean;
  selectedDate: string;
  selectedTime: string;
}): string {
  if (!params.expiryEnabled || !params.selectedDate) {
    return 'No expiry';
  }

  const value = new Date(`${params.selectedDate}T${params.selectedTime || '23:59'}:00`);

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(value)
    .replace(',', ' at');
}
```

- [ ] **Step 4: Replace the flat editor with the two-step scheduling layout**

Update `src/features/admin/components/AdminCouponEditorForm.tsx` to:

```tsx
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
} from '@/src/features/admin/lib/adminCoupons';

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

  return `${form.currency || 'INR'} ${form.discount_value || '0'} off paid consultations`;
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

  const expirySummary = formatAdminCouponExpirySummary(expiryState);
  const preparedForm = {
    ...form,
    expires_at: adminCouponExpiryValueFromState(expiryState),
  };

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

  function applyQuickPreset(preset: 'end_of_today' | 'end_of_week' | 'end_of_month') {
    const quickSelection = getAdminCouponQuickExpirySelection({ preset, nowDate: todayDate });
    setExpiryState({
      expiryEnabled: true,
      selectedDate: quickSelection.selectedDate,
      selectedTime: quickSelection.selectedTime,
      visibleMonth: quickSelection.visibleMonth,
    });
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
                    <strong className={styles.couponIdentityValue}>{form.code || 'Unavailable'}</strong>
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
                    onChange={(event) =>
                      setExpiryState((current) => ({
                        ...current,
                        expiryEnabled: !event.target.checked,
                        selectedDate: event.target.checked ? '' : current.selectedDate,
                      }))
                    }
                  />
                  <span className={styles.helperText}>No expiry</span>
                </label>
              </div>

              <div className={styles.couponQuickActionRow}>
                <button type="button" className={styles.secondaryButton} onClick={() => applyQuickPreset('end_of_today')}>
                  End of today
                </button>
                <button type="button" className={styles.secondaryButton} onClick={() => applyQuickPreset('end_of_week')}>
                  End of week
                </button>
                <button type="button" className={styles.secondaryButton} onClick={() => applyQuickPreset('end_of_month')}>
                  End of month
                </button>
              </div>

              <div className={styles.couponCalendarCard}>
                <div className={styles.couponCalendarHeader}>
                  <button
                    type="button"
                    className={styles.iconButton}
                    onClick={() =>
                      setExpiryState((current) => ({
                        ...current,
                        visibleMonth: shiftVisibleMonth(current.visibleMonth, -1),
                      }))
                    }
                  >
                    <span aria-hidden="true">←</span>
                  </button>
                  <p className={styles.itemTitle}>
                    {new Intl.DateTimeFormat('en-IN', {
                      month: 'long',
                      year: 'numeric',
                    }).format(new Date(`${expiryState.visibleMonth}-01T00:00:00`))}
                  </p>
                  <button
                    type="button"
                    className={styles.iconButton}
                    onClick={() =>
                      setExpiryState((current) => ({
                        ...current,
                        visibleMonth: shiftVisibleMonth(current.visibleMonth, 1),
                      }))
                    }
                  >
                    <span aria-hidden="true">→</span>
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
```

- [ ] **Step 5: Re-run the helper tests and make sure the richer form still compiles**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`
- `npm run typecheck`

Expected:
- PASS for admin coupon helper tests
- PASS for TypeScript

- [ ] **Step 6: Commit the form rebuild**

```bash
git add src/features/admin/components/AdminCouponEditorForm.tsx src/features/admin/lib/adminCoupons.ts src/features/admin/lib/adminCoupons.test.ts
git commit -m "feat: rebuild coupon editor flow"
```

## Task 3: Add Matching Coupons Editor Styling

**Files:**
- Modify: `src/features/admin/components/AdminPortalPage.module.css`

- [ ] **Step 1: Add the coupons-editor layout and calendar styles**

Append to `src/features/admin/components/AdminPortalPage.module.css`:

```css
.couponEditorShell {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(280px, 0.9fr);
  gap: 20px;
  align-items: start;
}

.couponEditorMain {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.couponEditorHero,
.couponEditorStepCard,
.couponEditorSummaryCard {
  border: 1px solid var(--admin-panel-border-soft);
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.04);
  padding: 18px;
}

.couponEditorHeroHeader,
.couponEditorStepHeader,
.couponCalendarHeader,
.couponSummaryRow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.couponEditorGrid,
.couponEditorSecondaryGrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.couponIdentityBlock {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1px solid rgba(174, 135, 239, 0.24);
  background: rgba(174, 135, 239, 0.08);
}

.couponIdentityValue {
  color: var(--admin-text-strong);
  font-size: 1.1rem;
  letter-spacing: 0.04em;
}

.couponQuickActionRow,
.couponTimePresetGrid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.couponCalendarCard {
  padding: 18px;
  border-radius: 18px;
  border: 1px solid var(--admin-panel-border-soft);
  background: rgba(255, 255, 255, 0.03);
}

.couponCalendarWeekHeader,
.couponCalendarGrid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
}

.couponCalendarWeekHeader {
  margin: 14px 0 8px;
}

.couponCalendarWeekCell {
  text-align: center;
  color: var(--admin-text-muted);
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.couponCalendarDay,
.couponCalendarDayEmpty {
  min-height: 46px;
  border-radius: 12px;
}

.couponCalendarDay {
  border: 1px solid var(--admin-panel-border-soft);
  background: rgba(255, 255, 255, 0.04);
  color: var(--admin-text-soft);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 160ms ease,
    border-color 160ms ease,
    background-color 160ms ease;
}

.couponCalendarDay:hover {
  transform: translateY(-1px);
  border-color: rgba(174, 135, 239, 0.3);
  background: rgba(174, 135, 239, 0.1);
}

.couponCalendarDaySelected {
  border-color: rgba(174, 135, 239, 0.42);
  background: rgba(174, 135, 239, 0.22);
  color: var(--admin-text-strong);
}

.couponCalendarDayToday {
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.22);
}

.couponTimeChip {
  min-height: 42px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--admin-panel-border-soft);
  background: rgba(255, 255, 255, 0.04);
  color: var(--admin-text-soft);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.couponTimeChipActive {
  border-color: rgba(174, 135, 239, 0.42);
  background: rgba(174, 135, 239, 0.18);
  color: var(--admin-text-strong);
}

.couponEditorStepCardMuted {
  opacity: 0.64;
}

.couponToggleRow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.couponSummaryList {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 16px;
}

@media (max-width: 1080px) {
  .couponEditorShell {
    grid-template-columns: minmax(0, 1fr);
  }

  .couponEditorSummaryCard {
    order: 1;
  }
}

@media (max-width: 720px) {
  .couponEditorGrid,
  .couponEditorSecondaryGrid {
    grid-template-columns: minmax(0, 1fr);
  }

  .couponCalendarDay,
  .couponCalendarDayEmpty {
    min-height: 40px;
  }
}
```

- [ ] **Step 2: Run typecheck to catch class-name or JSX drift**

Run: `npm run typecheck`

Expected: PASS

- [ ] **Step 3: Commit the visual styling**

```bash
git add src/features/admin/components/AdminPortalPage.module.css
git commit -m "feat: style coupon editor refresh"
```

## Task 4: Tighten Add/Edit Copy And Final Verification

**Files:**
- Modify: `src/features/admin/components/AdminAddCouponPage.tsx`
- Modify: `src/features/admin/components/AdminEditCouponPage.tsx`
- Modify: `src/features/admin/components/AdminCouponEditorForm.tsx`

- [ ] **Step 1: Update the page copy to better match the new editor structure**

In `src/features/admin/components/AdminAddCouponPage.tsx`, use:

```tsx
  return (
    <AdminCouponEditorForm
      title="Add new coupon"
      body="Define the discount first, then schedule when the coupon should expire. You can leave expiry off for evergreen campaigns."
      submitLabel="Create coupon"
      submittingLabel="Creating..."
      initialValues={INITIAL_FORM}
      onSubmit={handleCreateCoupon}
    />
  );
```

In `src/features/admin/components/AdminEditCouponPage.tsx`, use:

```tsx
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
```

- [ ] **Step 2: Run the final targeted verification**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`
- `npm run typecheck`

Expected:
- PASS for the admin coupon tests
- PASS for TypeScript

Manual check:
- Open `/admin/coupons/add-new`
- Verify the editor shows the new hero block, date step, time step, and summary panel
- Toggle `No expiry` and confirm the summary switches to `No expiry`
- Pick a date on the calendar and a time preset and confirm the summary updates
- Open `/admin/coupons/<couponId>/edit`
- Verify the coupon code is shown as a read-only identity block instead of a disabled input

- [ ] **Step 3: Commit the polish pass**

```bash
git add src/features/admin/components/AdminAddCouponPage.tsx src/features/admin/components/AdminEditCouponPage.tsx src/features/admin/components/AdminCouponEditorForm.tsx
git commit -m "feat: polish coupon editor copy"
```

## Self-Review

- Spec coverage:
  - stronger page structure: Task 2 and Task 3
  - calendar-based date selection: Task 1 and Task 2
  - separate time section: Task 2
  - live summary and no-expiry behavior: Task 1 and Task 2
  - add/edit parity: Task 2 and Task 4
- Placeholder scan: no `TODO`, `TBD`, or “implement later” markers remain.
- Type consistency:
  - `adminCouponExpiryStateFromFormValue`, `adminCouponExpiryValueFromState`, `buildAdminCouponCalendarCells`, `getAdminCouponQuickExpirySelection`, and `formatAdminCouponExpirySummary` are defined in Task 1 / Task 2 before being consumed by the form rebuild.
