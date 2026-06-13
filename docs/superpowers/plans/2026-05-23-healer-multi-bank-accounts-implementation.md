# Healer Multi-Bank Accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add multiple healer bank accounts with a required primary payout account and a two-column bank-details management UI.

**Architecture:** Migrate `healer_bank_accounts` from one-row-per-healer to many-rows-per-healer with a unique primary flag. Expose list/create/update/set-primary/delete actions through a healer API and update payout creation to read the primary account only.

**Tech Stack:** Next.js App Router, React, TypeScript, Supabase

---

### Task 1: Migrate healer bank accounts to a multi-account schema

**Files:**
- Create: `supabase/migrations/20260523101500_add_multiple_healer_bank_accounts.sql`
- Test: `src/features/healer/lib/healerBankAccountsMigration.test.ts`

- [ ] Add row IDs and `is_primary`.
- [ ] Allow authenticated deletes.
- [ ] Enforce one primary account per healer.

### Task 2: Add primary-aware healer bank account server helpers and API

**Files:**
- Modify: `src/features/healer/lib/healerPayments.ts`
- Create: `app/api/healer/bank-accounts/route.ts`
- Modify: `src/features/admin/lib/adminHealerPayouts.ts`
- Test: `src/features/healer/lib/healerPayments.test.ts`
- Test: `src/features/admin/lib/adminHealerPayouts.test.ts`

- [ ] List multiple accounts for the healer UI.
- [ ] Keep `getHealerBankAccount` focused on the primary account.
- [ ] Force replacement-primary selection before deleting the primary account.
- [ ] Read only the primary account during payout creation.

### Task 3: Convert the healer bank-details page to a two-column management workspace

**Files:**
- Modify: `src/features/healer/components/HealerBankDetailsPage.tsx`
- Modify: `app/healer/bank-details/page.tsx`
- Modify: `src/features/healer/components/HealerPortalPage.module.css`
- Test: `src/features/healer/components/HealerBankDetailsPage.test.ts`

- [ ] Put the add/update form on the left.
- [ ] Render saved accounts as view-only cards on the right.
- [ ] Add `Make primary` and guarded delete flows.
