# Doctor Payout History Pagination Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add true server-side numbered pagination to the doctor payout history page with 5 transactions per page.

**Architecture:** Extend the doctor payouts data contract to include pagination metadata and limit database reads to the requested page. Update the doctor payouts API and page component to request page-sized data and render classic numbered pagination without a full-page loading transition.

**Tech Stack:** Next.js App Router, React, TypeScript, Supabase

---

### Task 1: Add paginated doctor payout data contract

**Files:**
- Modify: `src/features/doctor/lib/doctorPayments.ts`
- Test: `src/features/doctor/lib/doctorPayments.test.ts`

- [ ] Add pagination metadata and page-size handling to the doctor payouts response type and list query.
- [ ] Update the doctor payments source-based test to assert pagination query behavior.

### Task 2: Wire the API and initial route to page-sized requests

**Files:**
- Modify: `app/api/doctor/payouts/route.ts`
- Modify: `app/doctor/payouts/page.tsx`
- Test: `src/features/doctor/lib/doctorPayments.test.ts`

- [ ] Parse `page` and `limit` in the API route and pass them into the payouts list function.
- [ ] Request page `1` and limit `5` on the initial server render.

### Task 3: Render smooth numbered pagination in the doctor payouts page

**Files:**
- Modify: `src/features/doctor/components/DoctorPayoutsPage.tsx`
- Modify: `src/features/doctor/components/DoctorPortalPage.module.css`
- Test: `src/features/doctor/components/DoctorPayoutsPage.test.ts`

- [ ] Add numbered pagination controls and fetch the requested page on demand.
- [ ] Keep the current table visible during page transitions and disable controls while loading.
- [ ] Update the page source test to assert the numbered pagination UI and 5-row page size contract.
