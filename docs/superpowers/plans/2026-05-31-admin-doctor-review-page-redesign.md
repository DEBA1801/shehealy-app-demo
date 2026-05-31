# Admin Doctor Review Page Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the admin doctor review detail page so it matches the reference layout more closely, with a stronger doctor hero, a screenshot-style availability board, and an audit-oriented readiness panel.

**Architecture:** Keep the existing `AdminDoctorReviewPage` data flow and review actions intact, extract lightweight pure helpers for layout/view-model derivation where testing is useful, and restyle the page in place through `AdminPortalPage.module.css`. Verify the redesign with page layout tests plus helper-level tests for the readiness and schedule mapping logic.

**Tech Stack:** Next.js, React, TypeScript, CSS Modules, Node test runner

---

### Task 1: Add failing tests for the new doctor review layout contract

**Files:**
- Modify: `src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`
- Test: `src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
test('doctor detail hero renders screenshot-style profile and pricing structure', () => {
  const component = readComponent();

  assert.match(component, /Doctor profile summary/);
  assert.match(component, /Availability/);
  assert.match(component, /Consultation charge/);
  assert.match(component, /styles\.doctorProfileHero/);
  assert.match(component, /styles\.doctorHeroFeeCard/);
  assert.match(component, /styles\.availabilityBoard/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`
Expected: FAIL because the new layout strings and classes do not exist yet.

- [ ] **Step 3: Expand the layout expectations for the readiness audit card and right rail**

```ts
test('doctor detail renders audit-style readiness card and about rail', () => {
  const component = readComponent();

  assert.match(component, /Directory and compliance audit/);
  assert.match(component, /Needs attention/);
  assert.match(component, /styles\.readinessAuditCard/);
  assert.match(component, /styles\.aboutRailList/);
});
```

- [ ] **Step 4: Re-run the layout test file**

Run: `npm test -- src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`
Expected: FAIL with missing matches for the new screenshot-inspired structure.

- [ ] **Step 5: Commit**

```bash
git add src/features/admin/components/AdminDoctorReviewPage.layout.test.ts
git commit -m "test: capture doctor review redesign layout"
```

### Task 2: Add failing tests for pure schedule/readiness view-model helpers

**Files:**
- Create: `src/features/admin/lib/adminDoctorReviewPage.test.ts`
- Create: `src/features/admin/lib/adminDoctorReviewPage.ts`
- Test: `src/features/admin/lib/adminDoctorReviewPage.test.ts`

- [ ] **Step 1: Write the failing helper tests**

```ts
test('buildDoctorAvailabilityBoard marks selected weekdays with slot chips', () => {
  const board = buildDoctorAvailabilityBoard({
    weekdays: [1, 3, 5],
    start_time: '09:00:00',
    end_time: '11:00:00',
  });

  assert.equal(board[1].slots[0], '9:00 am - 11:00 am');
  assert.equal(board[2].isActive, false);
});

test('buildDoctorReadinessAudit summarizes missing fields and completion', () => {
  const audit = buildDoctorReadinessAudit({
    verification_status: 'pending',
    readiness: {
      ready_for_directory: false,
      missing_fields: ['bio', 'fee_amount'],
    },
  });

  assert.equal(audit.missingCount, 2);
  assert.equal(audit.statusLabel, 'Needs attention');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/features/admin/lib/adminDoctorReviewPage.test.ts`
Expected: FAIL because the helper module does not exist yet.

- [ ] **Step 3: Add the minimal helper module exports**

```ts
export function buildDoctorAvailabilityBoard() {
  return [];
}

export function buildDoctorReadinessAudit() {
  return {
    missingCount: 0,
    statusLabel: '',
    completionPercent: 0,
    checks: [],
    missingFieldLabels: [],
  };
}
```

- [ ] **Step 4: Re-run the helper tests**

Run: `npm test -- src/features/admin/lib/adminDoctorReviewPage.test.ts`
Expected: FAIL with assertion mismatches instead of missing module errors.

- [ ] **Step 5: Commit**

```bash
git add src/features/admin/lib/adminDoctorReviewPage.ts src/features/admin/lib/adminDoctorReviewPage.test.ts
git commit -m "test: define doctor review page view-model expectations"
```

### Task 3: Implement the helper logic and wire it into the page

**Files:**
- Modify: `src/features/admin/components/AdminDoctorReviewPage.tsx`
- Modify: `src/features/admin/lib/adminDoctorReviewPage.ts`
- Test: `src/features/admin/lib/adminDoctorReviewPage.test.ts`

- [ ] **Step 1: Implement the helper logic**

```ts
export function buildDoctorAvailabilityBoard(recurringAvailability) {
  return FULL_WEEK.map((weekday) => ({
    weekday,
    label: formatWeekdayLabel(weekday),
    isActive: recurringAvailability?.weekdays.includes(weekday) ?? false,
    slots:
      recurringAvailability?.weekdays.includes(weekday)
        ? [`${formatPlainTimeValue(recurringAvailability.start_time)} - ${formatPlainTimeValue(recurringAvailability.end_time)}`]
        : [],
  }));
}
```

- [ ] **Step 2: Implement the readiness audit derivation**

```ts
export function buildDoctorReadinessAudit(doctor) {
  const checks = [
    {
      label: 'Directory readiness',
      passed: doctor.readiness.ready_for_directory,
    },
    {
      label: 'Verification review',
      passed: doctor.verification_status === 'verified',
    },
  ];

  return {
    checks,
    missingCount: doctor.readiness.missing_fields.length,
    statusLabel:
      doctor.readiness.ready_for_directory ? 'Directory ready' : 'Needs attention',
  };
}
```

- [ ] **Step 3: Re-run helper tests**

Run: `npm test -- src/features/admin/lib/adminDoctorReviewPage.test.ts`
Expected: PASS

- [ ] **Step 4: Update the page to consume the helper output**

```tsx
const availabilityBoard = buildDoctorAvailabilityBoard(recurringAvailability);
const readinessAudit = buildDoctorReadinessAudit(doctorDetail);
```

- [ ] **Step 5: Commit**

```bash
git add src/features/admin/components/AdminDoctorReviewPage.tsx src/features/admin/lib/adminDoctorReviewPage.ts src/features/admin/lib/adminDoctorReviewPage.test.ts
git commit -m "feat: derive doctor review readiness and schedule view models"
```

### Task 4: Restructure the doctor detail page markup to match the screenshot

**Files:**
- Modify: `src/features/admin/components/AdminDoctorReviewPage.tsx`
- Test: `src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`

- [ ] **Step 1: Replace the existing hero with a screenshot-style profile summary**

```tsx
<section className={styles.doctorProfileHero}>
  <div className={styles.doctorProfileHeroMain}>...</div>
  <aside className={styles.doctorHeroFeeCard}>...</aside>
</section>
```

- [ ] **Step 2: Replace the schedule cards with the weekly availability board**

```tsx
<section className={styles.panel}>
  <div className={styles.sectionHeader}>...</div>
  <article className={styles.availabilityBoard}>...</article>
</section>
```

- [ ] **Step 3: Move the readiness content into the right rail as an audit card**

```tsx
<section className={styles.panel}>
  <div className={styles.sectionHeader}>...</div>
  <div className={styles.readinessAuditCard}>...</div>
</section>
```

- [ ] **Step 4: Re-run the layout test file**

Run: `npm test -- src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/features/admin/components/AdminDoctorReviewPage.tsx src/features/admin/components/AdminDoctorReviewPage.layout.test.ts
git commit -m "feat: redesign doctor review page structure"
```

### Task 5: Implement the screenshot-style CSS system and verify everything

**Files:**
- Modify: `src/features/admin/components/AdminPortalPage.module.css`
- Modify: `src/features/admin/components/AdminDoctorReviewPage.tsx`
- Test: `src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`
- Test: `src/features/admin/lib/adminDoctorReviewPage.test.ts`

- [ ] **Step 1: Add dedicated hero, availability board, readiness audit, and right rail styles**

```css
.doctorProfileHero { ... }
.availabilityBoard { ... }
.availabilityDayColumn { ... }
.readinessAuditCard { ... }
.aboutRailList { ... }
```

- [ ] **Step 2: Tune responsive behavior for the new two-column composition**

```css
@media (max-width: 960px) {
  .doctorProfileHero,
  .availabilityBoardGrid,
  .aboutRailList {
    grid-template-columns: 1fr;
  }
}
```

- [ ] **Step 3: Run the targeted tests**

Run: `npm test -- src/features/admin/components/AdminDoctorReviewPage.layout.test.ts src/features/admin/lib/adminDoctorReviewPage.test.ts`
Expected: PASS

- [ ] **Step 4: Run typecheck**

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/features/admin/components/AdminPortalPage.module.css src/features/admin/components/AdminDoctorReviewPage.tsx src/features/admin/components/AdminDoctorReviewPage.layout.test.ts src/features/admin/lib/adminDoctorReviewPage.ts src/features/admin/lib/adminDoctorReviewPage.test.ts
git commit -m "feat: ship doctor review page redesign"
```
