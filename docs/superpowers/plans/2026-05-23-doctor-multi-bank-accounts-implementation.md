# Doctor Multi-Bank Accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add multiple doctor bank accounts with a required primary payout account and a two-column bank-details management UI.

**Architecture:** Migrate `doctor_bank_accounts` from one-row-per-doctor to many-rows-per-doctor with a unique primary flag. Expose list/create/update/set-primary/delete actions through a doctor API and update payout creation to read the primary account only.

**Tech Stack:** Next.js App Router, React, TypeScript, Supabase

---

### Task 1: Migrate doctor bank accounts to a multi-account schema

**Files:**
- Create: `supabase/migrations/20260523101500_add_multiple_doctor_bank_accounts.sql`
- Test: `src/features/doctor/lib/doctorBankAccountsMigration.test.ts`

- [ ] Add row IDs and `is_primary`.
- [ ] Allow authenticated deletes.
- [ ] Enforce one primary account per doctor.

### Task 2: Add primary-aware doctor bank account server helpers and API

**Files:**
- Modify: `src/features/doctor/lib/doctorPayments.ts`
- Create: `app/api/doctor/bank-accounts/route.ts`
- Modify: `src/features/admin/lib/adminDoctorPayouts.ts`
- Test: `src/features/doctor/lib/doctorPayments.test.ts`
- Test: `src/features/admin/lib/adminDoctorPayouts.test.ts`

- [ ] List multiple accounts for the doctor UI.
- [ ] Keep `getDoctorBankAccount` focused on the primary account.
- [ ] Force replacement-primary selection before deleting the primary account.
- [ ] Read only the primary account during payout creation.

### Task 3: Convert the doctor bank-details page to a two-column management workspace

**Files:**
- Modify: `src/features/doctor/components/DoctorBankDetailsPage.tsx`
- Modify: `app/doctor/bank-details/page.tsx`
- Modify: `src/features/doctor/components/DoctorPortalPage.module.css`
- Test: `src/features/doctor/components/DoctorBankDetailsPage.test.ts`

- [ ] Put the add/update form on the left.
- [ ] Render saved accounts as view-only cards on the right.
- [ ] Add `Make primary` and guarded delete flows.
