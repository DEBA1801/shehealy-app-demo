# Admin Cookie Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the main admin workspace's first-load auth and data fetch for `/admin`, workspace query views, and `/admin/system-health/issues` from client-only session bootstrapping to cookie-readable server rendering.

**Architecture:** Reuse the shared cookie-backed Supabase session helpers created by the doctor and patient work. Add admin-specific server auth resolution, derive the active admin workspace on the server, load the matching initial payload, and hydrate existing client components through additive `initial*` props. Keep client-side admin mutations and later refreshes on the existing `/api/admin/*` endpoints.

**Tech Stack:** Next.js App Router, React client/server components, TypeScript, Supabase JS, Node test runner, existing admin data loaders in `src/features/admin/lib`.

---

## File Map

- `src/features/admin/lib/adminAuth.ts`
  - Export the admin-access policy so server pages and API routes use the same role/email check.
- `src/features/admin/lib/adminServerSession.ts`
  - New admin server auth helper that reads the shared auth cookie, resolves the Supabase user, verifies admin access, and returns redirect decisions.
- `src/features/admin/lib/adminServerSession.test.ts`
  - Tests for redirect target generation and admin access policy.
- `src/features/admin/lib/adminWorkspaceRouting.ts`
  - New pure helper that resolves the active admin workspace from path/search params and builds canonical next paths.
- `src/features/admin/lib/adminWorkspaceRouting.test.ts`
  - Tests for dashboard, doctors, patients, appointments, and system-health route resolution.
- `src/features/admin/lib/adminPortalInitialState.ts`
  - New pure helper module for validating scoped initial admin payloads.
- `src/features/admin/lib/adminPortalInitialState.test.ts`
  - Tests covering initial dashboard, doctor roster, patient roster, appointment roster, and system-health payload guards.
- `app/admin/page.tsx`
  - Convert to async server page that resolves admin auth and loads initial workspace data.
- `app/admin/[...slug]/page.tsx`
  - Convert catch-all admin entry to the same server-gated workspace loader.
- `src/features/admin/components/AdminResetRoute.tsx`
  - Accept server-provided initial workspace data and stop wrapping scoped routes in `RequireAdminSession`.
- `src/features/admin/components/AdminResetPage.tsx`
  - Accept initial workspace data and pass it to the selected workspace component.
- `src/features/admin/components/AdminDashboardEnhanced.tsx`
  - Accept `initialDashboardData` and pass it to `useDashboardData`.
- `src/features/admin/hooks/useDashboardData.ts`
  - Seed state from initial dashboard data and skip the first fetch when it matches the active period.
- `src/features/admin/components/AdminDoctorReviewPage.tsx`
  - Accept initial doctor roster data for the directory view.
- `src/features/admin/hooks/useAdminDoctors.ts`
  - Seed roster state from matching initial data and skip the first fetch.
- `src/features/admin/components/AdminPatientDirectoryPage.tsx`
  - Accept initial patient roster data.
- `src/features/admin/hooks/useAdminPatients.ts`
  - Seed roster state from matching initial data and skip the first fetch.
- `src/features/admin/components/AdminAppointmentsPage.tsx`
  - Accept initial appointment roster data.
- `src/features/admin/hooks/useAdminAppointments.ts`
  - Seed appointment state from matching initial data and skip the first fetch.
- `src/features/admin/components/AdminSystemHealthIssuesPage.tsx`
  - Accept initial system-health issue data.
- `src/features/admin/lib/adminInitialWorkspaceData.ts`
  - New server-only loader that returns the correct scoped initial payload for the resolved workspace.

### Task 1: Add Admin Server Auth Resolution

**Files:**
- Modify: `src/features/admin/lib/adminAuth.ts`
- Create: `src/features/admin/lib/adminServerSession.ts`
- Test: `src/features/admin/lib/adminServerSession.test.ts`

- [ ] **Step 1: Write failing admin server session tests**

Create tests that assert:

- missing sessions redirect to `/admin/login?next=%2Fadmin`
- user metadata role `admin` is accepted
- emails listed in `SHEHEALY_ADMIN_EMAILS` are accepted case-insensitively
- non-admin users are rejected

- [ ] **Step 2: Run the test and verify it fails**

Run: `npm test -- src/features/admin/lib/adminServerSession.test.ts`

Expected: FAIL because `adminServerSession.ts` does not exist.

- [ ] **Step 3: Implement admin access policy export and server session helper**

Export `isAdminUser` from `adminAuth.ts`. Add `adminServerSession.ts` with pure helpers plus `requireAdminPageSession(nextPath)`.

- [ ] **Step 4: Run the test and verify it passes**

Run: `npm test -- src/features/admin/lib/adminServerSession.test.ts`

Expected: PASS.

### Task 2: Add Admin Workspace Routing And Initial-State Guards

**Files:**
- Create: `src/features/admin/lib/adminWorkspaceRouting.ts`
- Test: `src/features/admin/lib/adminWorkspaceRouting.test.ts`
- Create: `src/features/admin/lib/adminPortalInitialState.ts`
- Test: `src/features/admin/lib/adminPortalInitialState.test.ts`

- [ ] **Step 1: Write failing routing and guard tests**

Cover:

- `/admin` resolves to dashboard
- `/admin?workspace=doctors` resolves to doctors
- `/admin?workspace=patients` resolves to patients
- `/admin?workspace=appointments` resolves to appointments
- `/admin/system-health/issues` resolves to system health issues
- roster guards accept empty arrays when the payload shape is valid

- [ ] **Step 2: Run tests and verify they fail**

Run: `npm test -- src/features/admin/lib/adminWorkspaceRouting.test.ts src/features/admin/lib/adminPortalInitialState.test.ts`

Expected: FAIL because helper modules do not exist.

- [ ] **Step 3: Implement pure routing and initial-state helpers**

Add small helpers with no React or Next dependencies.

- [ ] **Step 4: Run tests and verify they pass**

Run: `npm test -- src/features/admin/lib/adminWorkspaceRouting.test.ts src/features/admin/lib/adminPortalInitialState.test.ts`

Expected: PASS.

### Task 3: Add Server Initial Workspace Loader And Server-Gate Admin Routes

**Files:**
- Create: `src/features/admin/lib/adminInitialWorkspaceData.ts`
- Modify: `app/admin/page.tsx`
- Modify: `app/admin/[...slug]/page.tsx`
- Modify: `src/features/admin/components/AdminResetRoute.tsx`
- Modify: `src/features/admin/components/AdminResetPage.tsx`

- [ ] **Step 1: Implement scoped initial workspace loader**

Create a server-only loader that maps resolved workspace state to:

- dashboard: `getAdminDashboardData({ period: 'today' })`
- doctors: `listAdminDoctorList({ status: 'all', search: '', page: 1, limit: 12 })`
- patients: `listAdminPatientList({ status: 'all', search: '', page: 1, limit: 20 })`
- appointments: `listAdminAppointments({ status: 'all', page: 1, limit: 20 })`
- system health issues: `getAdminSystemHealthIssuesPage({ page: 1, limit: 20 })`

- [ ] **Step 2: Convert admin page entries to server auth and data loading**

Use `requireAdminPageSession(nextPath)`, `resolveAdminWorkspaceRoute`, and `loadAdminInitialWorkspaceData`.

- [ ] **Step 3: Pass initial payload into the client workspace router**

Remove `RequireAdminSession` from the scoped server-gated path and pass `initialWorkspaceData` into `AdminResetPage`.

- [ ] **Step 4: Run targeted tests**

Run: `npm test -- src/features/admin/lib/adminServerSession.test.ts src/features/admin/lib/adminWorkspaceRouting.test.ts src/features/admin/lib/adminPortalInitialState.test.ts`

Expected: PASS.

### Task 4: Hydrate Dashboard, Doctor, Patient, Appointment, And System-Health Views

**Files:**
- Modify: `src/features/admin/components/AdminDashboardEnhanced.tsx`
- Modify: `src/features/admin/hooks/useDashboardData.ts`
- Modify: `src/features/admin/components/AdminDoctorReviewPage.tsx`
- Modify: `src/features/admin/hooks/useAdminDoctors.ts`
- Modify: `src/features/admin/components/AdminPatientDirectoryPage.tsx`
- Modify: `src/features/admin/hooks/useAdminPatients.ts`
- Modify: `src/features/admin/components/AdminAppointmentsPage.tsx`
- Modify: `src/features/admin/hooks/useAdminAppointments.ts`
- Modify: `src/features/admin/components/AdminSystemHealthIssuesPage.tsx`

- [ ] **Step 1: Add optional initial props to workspace components**

Each component should pass its scoped initial payload into the matching hook.

- [ ] **Step 2: Update hooks to seed state and skip first fetch**

When initial data matches the active filter/page/limit/period, initialize state from it, cache it, and return before the first effect fetch.

- [ ] **Step 3: Keep subsequent fetches and mutations unchanged**

Parameter changes, manual reloads, and mutations continue to use existing client API helpers.

- [ ] **Step 4: Run focused admin tests**

Run: `npm test -- src/features/admin/lib/adminServerSession.test.ts src/features/admin/lib/adminWorkspaceRouting.test.ts src/features/admin/lib/adminPortalInitialState.test.ts src/features/admin/lib/adminAppointments.test.ts src/features/admin/lib/adminPatients.test.ts src/features/admin/lib/dashboard.test.ts`

Expected: PASS.

### Task 5: Final Verification

**Files:**
- No code changes expected.

- [ ] **Step 1: Run full type verification**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 2: Start the app for manual verification**

Run: `npm run dev`

Open:

- `http://localhost:3000/admin`
- `http://localhost:3000/admin?workspace=doctors`
- `http://localhost:3000/admin?workspace=patients`
- `http://localhost:3000/admin?workspace=appointments`
- `http://localhost:3000/admin/system-health/issues`

Expected:

- signed-in admins land directly on populated pages without the old route-gate loading screen
- signed-out users redirect to `/admin/login?next=...`
- non-admin users cannot view the workspace
- existing admin mutations still work after hydration
