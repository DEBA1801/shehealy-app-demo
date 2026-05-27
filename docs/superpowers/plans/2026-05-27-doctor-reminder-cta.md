# Doctor Reminder CTA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a lightweight admin reminder email action to the doctor review hero that does not change review status, then switch that CTA to inline approval once the doctor profile is ready.

**Architecture:** Extend the existing admin doctor mutation flow with a separate reminder action that only logs and notifies. Reuse the doctor review page hero as the single CTA surface, with UI state derived from current readiness and approval state.

**Tech Stack:** Next.js app routes, React client components, TypeScript, existing admin portal helpers, in-app notification catalog, email notification templates, Node text-based regression tests.

---

### Task 1: Lock the new behavior with tests

**Files:**
- Modify: `src/shared/lib/notifications/templates.test.ts`
- Modify: `src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`

- [ ] Add a notification template coverage assertion for the new lightweight doctor reminder email.
- [ ] Add doctor review page layout assertions for a hero CTA that renders `Send reminder`, `Approve doctor`, and an inline success state container.

### Task 2: Add backend reminder support

**Files:**
- Modify: `src/shared/lib/notifications/types.ts`
- Modify: `src/shared/lib/notifications/templates.tsx`
- Modify: `src/shared/lib/notifications/index.ts`
- Modify: `src/shared/lib/notificationCatalog.ts`
- Modify: `src/features/admin/lib/adminDoctors.ts`
- Modify: `src/features/admin/lib/adminPortal.ts`
- Modify: `app/api/admin/doctors/route.ts`

- [ ] Add a new email template key and payload for doctor reminder emails.
- [ ] Queue doctor reminder email plus in-app notification without mutating `verification_status`.
- [ ] Extend admin doctor mutation types and API validation to accept a `send_reminder` action that requires a reason.

### Task 3: Wire the admin hero CTA

**Files:**
- Modify: `src/features/admin/hooks/useAdminDoctorDetail.ts`
- Modify: `src/features/admin/components/AdminDoctorReviewPage.tsx`
- Modify: `src/features/admin/components/AdminPortalPage.module.css`

- [ ] Add a hook method for sending reminder actions through the existing admin doctor endpoint.
- [ ] Replace the hero aside with a CTA module that shows `Send reminder` when the profile is not ready and `Approve doctor` when it is ready.
- [ ] Keep approval in the existing verification flow and surface a minimal inline success state inside the CTA after approval.

### Task 4: Verify the slice

**Files:**
- Test: `src/shared/lib/notifications/templates.test.ts`
- Test: `src/features/admin/components/AdminDoctorReviewPage.layout.test.ts`

- [ ] Run the targeted test files and inspect failures until both pass.
- [ ] Do a final pass over the changed doctor review flow to confirm the reminder action leaves status untouched and approval feedback stays inline.
