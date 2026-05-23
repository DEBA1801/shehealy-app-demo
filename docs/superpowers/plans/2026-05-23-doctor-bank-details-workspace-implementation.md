# Doctor Bank Details Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a dedicated doctor bank-details workspace under Earnings and replace the embedded earnings-page bank form with a required setup CTA.

**Architecture:** Keep bank account persistence in the existing doctor bank-account API while moving the doctor-facing edit UI to a new App Router page. Use the Earnings page as the setup gate and sidebar submenu as the main discovery path.

**Tech Stack:** Next.js App Router, React, TypeScript

---

### Task 1: Extend doctor earnings navigation

**Files:**
- Modify: `src/features/doctor/lib/doctorNav.ts`
- Modify: `src/features/doctor/components/DoctorShell.tsx`
- Test: `src/features/doctor/lib/doctorNav.test.ts`

- [ ] Add `Bank details` under the existing `Earnings` submenu.
- [ ] Keep the `Earnings` parent active for `/doctor/bank-details`.

### Task 2: Create the dedicated doctor bank-details page

**Files:**
- Create: `app/doctor/bank-details/page.tsx`
- Create: `src/features/doctor/components/DoctorBankDetailsPage.tsx`
- Modify: `src/features/doctor/components/DoctorPortalPage.module.css`
- Test: `src/features/doctor/components/DoctorBankDetailsPage.test.ts`

- [ ] Build a focused bank-details page that uses the existing doctor bank-account API.
- [ ] Make missing details feel like payout setup, not optional profile polish.
- [ ] Show masked summary plus explicit update action when details already exist.

### Task 3: Convert Earnings into a setup/status entry point

**Files:**
- Modify: `src/features/doctor/components/DoctorEarningsPage.tsx`
- Test: `src/features/doctor/components/DoctorEarningsPage.copy.test.ts`

- [ ] Remove the inline editable bank form from the earnings page.
- [ ] Add a strong setup CTA when bank details are missing.
- [ ] Add a compact status card with `Manage bank details` when details are already saved.
