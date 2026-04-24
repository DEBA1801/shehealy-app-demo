# Admin Appointment Detail Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the admin appointment detail page easier to understand and display both Razorpay order ID and Razorpay payment ID.

**Architecture:** Keep the existing `useAdminAppointmentDetail` API flow and render the already-exposed payment fields in the detail page. Improve clarity by adding small formatting helpers and scoped CSS classes in the existing admin stylesheet.

**Tech Stack:** Next.js App Router, React client component, CSS Modules, TypeScript, Supabase-backed admin API.

---

### Task 1: Add UI Helper Coverage

**Files:**
- Create: `src/features/admin/components/AdminAppointmentDetailPage.test.tsx`
- Modify: `package.json` only if there is no existing test command for component tests.

- [ ] **Step 1: Write the failing test**

Create `src/features/admin/components/AdminAppointmentDetailPage.test.tsx` with tests for the copy helpers that will be exported from the page component:

```tsx
import { describe, expect, test } from 'vitest';

import {
  formatAdminPaymentStatus,
  getRazorpayPaymentIdFallback,
} from './AdminAppointmentDetailPage';

describe('AdminAppointmentDetailPage helpers', () => {
  test('formats payment status for admin readability', () => {
    expect(formatAdminPaymentStatus('checkout_verified')).toBe('Checkout verified');
    expect(formatAdminPaymentStatus('order_created')).toBe('Order created');
    expect(formatAdminPaymentStatus(null)).toBe('No payment has been created yet');
  });

  test('explains when Razorpay payment ID is not available yet', () => {
    expect(getRazorpayPaymentIdFallback('order_created')).toBe(
      'No Razorpay payment ID yet. It appears after checkout is verified or captured.'
    );
    expect(getRazorpayPaymentIdFallback(null)).toBe('No payment record available');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- AdminAppointmentDetailPage.test.tsx`

Expected: FAIL because the helper exports do not exist yet, or because the project test script does not target Vitest directly. If the command is unsupported, inspect existing test commands and use the repository's component test command.

- [ ] **Step 3: Export helper functions from the component**

In `src/features/admin/components/AdminAppointmentDetailPage.tsx`, export helpers:

```tsx
export function formatAdminPaymentStatus(status: string | null | undefined): string {
  if (!status) {
    return 'No payment has been created yet';
  }

  return status
    .replace(/_/g, ' ')
    .replace(/^./, (character) => character.toUpperCase());
}

export function getRazorpayPaymentIdFallback(
  status: string | null | undefined
): string {
  if (!status) {
    return 'No payment record available';
  }

  return 'No Razorpay payment ID yet. It appears after checkout is verified or captured.';
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- AdminAppointmentDetailPage.test.tsx`

Expected: PASS for both helper tests.

### Task 2: Refresh Appointment Detail UI Copy And Payment Fields

**Files:**
- Modify: `src/features/admin/components/AdminAppointmentDetailPage.tsx`
- Modify: `src/features/admin/components/AdminPortalPage.module.css`

- [ ] **Step 1: Update component copy and detail rendering**

Edit `AdminAppointmentDetailPage.tsx` to:

- Change hero eyebrow to `Appointment overview`.
- Use `formatAdminPaymentStatus(detail.payment?.status)` for payment badges and summary.
- Add a fourth summary card labelled `Payment state`.
- Rename sections to `Patient contact`, `Doctor assigned`, `Schedule`, `Payment and pricing`, and `Clinical notes`.
- In payment details, add:

```tsx
<DetailItem
  label="Razorpay order ID"
  value={detail.payment?.razorpay_order_id ?? null}
  fallback="No Razorpay order has been created yet"
/>
<DetailItem
  label="Razorpay payment ID"
  value={detail.payment?.razorpay_payment_id ?? null}
  fallback={getRazorpayPaymentIdFallback(detail.payment?.status)}
/>
```

- [ ] **Step 2: Make `DetailItem` support contextual fallback copy**

Change the signature to:

```tsx
function DetailItem({
  label,
  value,
  fallback = 'Not available',
}: {
  label: string;
  value: string | null;
  fallback?: string;
}) {
  return (
    <article className={styles.detailInfoItem}>
      <p className={styles.detailInfoLabel}>{label}</p>
      <p className={styles.detailInfoValue}>{value || fallback}</p>
    </article>
  );
}
```

- [ ] **Step 3: Add scoped polish classes**

In `AdminPortalPage.module.css`, add classes for the refreshed appointment detail page:

```css
.detailHeroAsideFour {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.detailInfoValue {
  overflow-wrap: anywhere;
}

.paymentIdValue {
  font-family:
    'SFMono-Regular',
    SFMono-Regular,
    ui-monospace,
    Menlo,
    Monaco,
    Consolas,
    'Liberation Mono',
    'Courier New',
    monospace;
  font-size: 0.86rem;
}
```

Then use the classes only where needed. If `.detailHeroAside` is not CSS grid or already handles responsive cards well, do not add `.detailHeroAsideFour`.

- [ ] **Step 4: Verify type safety**

Run: `npm run typecheck`

Expected: PASS.

### Task 3: Browser Verification

**Files:**
- No code changes expected.

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

Expected: Next.js dev server starts, usually at `http://localhost:3000`.

- [ ] **Step 2: Inspect page**

Open: `http://localhost:3000/admin/appointments/f4125df2-646c-4ef9-984d-553f1179a425`

Expected:
- Header copy reads naturally for an admin.
- Payment section displays Razorpay order ID and Razorpay payment ID, or clear fallbacks.
- Long IDs wrap without breaking layout.
- Mobile and desktop layouts remain readable.

- [ ] **Step 3: Final verification**

Run: `npm run typecheck`

Expected: PASS with no TypeScript errors.
