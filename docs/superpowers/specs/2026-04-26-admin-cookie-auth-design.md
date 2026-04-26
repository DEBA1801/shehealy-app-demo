# Admin Cookie Auth Design

## Goal

Migrate the main admin workspace from client-only Supabase session bootstrapping to cookie-readable server auth and server-loaded initial data.

First rollout scope:

- `/admin`
- `/admin?workspace=doctors`
- `/admin?workspace=patients`
- `/admin?workspace=appointments`
- `/admin/system-health/issues`

Out of scope for this slice:

- coupon list, add, and edit pages
- patient detail workspace
- appointment detail workspace
- doctor detail review workspace
- admin mutation flows beyond preserving existing client-side behavior

## Existing Foundation

The doctor and patient cookie-auth work already added the shared foundation this migration needs:

- `lib/supabase.ts` uses cookie-backed browser storage.
- `src/shared/lib/supabaseCookieStorage.ts` mirrors the serialized Supabase session into `shehealy-supabase-auth`.
- `src/shared/lib/serverSupabaseSession.ts` reads the access token from cookies on the server.

Admin sign-in can therefore write the shared cookie already. The missing admin piece is route-level server auth and first-load data hydration.

## Problem

The admin portal still verifies access in client components:

- `RequireAdminSession` reads the browser session after hydration.
- `AdminShell` force-refreshes the client session and calls `/api/admin/me`.
- Workspace pages fetch `/api/admin/*` data after the route gate resolves.

This creates a two-step first load: admin session verification first, then page data loading. The main workspace is especially sensitive because dashboard, doctors, patients, and appointments are operational views.

## Proposed Approach

### 1. Admin Server Session Helper

Add an admin-specific server helper that:

- reads the mirrored Supabase access token from request cookies
- resolves the Supabase user on the server
- verifies admin access using the same role/email policy as API routes
- returns the authenticated admin user to server pages
- redirects invalid sessions to `/admin/login?next=...`

The existing API helper, `requireAdminUserFromRequest`, should continue to support bearer-token API calls from client mutations and refreshes.

### 2. Server Workspace Resolver

Add a small pure resolver for admin route state. It should derive the active workspace from pathname/search params:

- dashboard for `/admin`
- doctors for `?workspace=doctors`
- patients for `?workspace=patients`
- appointments for `?workspace=appointments`
- system health issues for `/admin/system-health/issues`

This lets server routes load only the data needed for the initial visible workspace.

### 3. Server-Loaded Initial Data

Convert the admin catch-all route entry into a server-gated shell:

- resolve admin auth on the server
- load initial data for the active workspace
- render the existing client workspace with optional initial payloads

The interactive admin UI should remain client-side for now. Existing mutation flows should continue through `/api/admin/*` and reload client data after actions.

### 4. Client Initial-State Hydration

Extend existing admin hooks/components with optional initial data:

- dashboard data
- doctor roster
- patient roster
- appointment roster
- system health issue page

When valid initial data is present, the first mount fetch should be skipped. Later parameter changes, manual refreshes, and mutations should keep using existing client API paths.

## Data Flow

### Before

1. browser boots admin route
2. `RequireAdminSession` checks browser session
3. `AdminShell` verifies `/api/admin/me`
4. workspace component mounts
5. workspace data fetch runs
6. populated admin UI renders

### After

1. server reads admin session from cookies
2. server validates admin access
3. server resolves active workspace
4. server loads matching initial data
5. client hydrates existing interactive admin UI

## Error Handling

Server-side rules:

- no cookie token: redirect to `/admin/login?next=...`
- invalid Supabase session: redirect to `/admin/login?next=...`
- non-admin user: redirect to `/admin/login?next=...`
- initial data failure: render the same page-level error surface via an initial error payload

Client-side rules:

- mutations keep existing API error handling
- later refreshes keep redirecting to admin login when the client session is missing
- client route changes outside the scoped initial payload fall back to existing fetch behavior

## Testing Strategy

Add focused tests for:

- admin redirect target generation
- admin role/email access policy
- admin server session decision helpers
- active workspace resolution
- initial-data guard helpers for dashboard, rosters, appointments, and system health issues

Run:

- targeted admin auth/initial-state tests
- existing admin regression tests
- `npm run typecheck`

Manual verification:

- signed-in admins land directly on populated scoped workspace pages
- signed-out users redirect to `/admin/login?next=...`
- non-admin users do not see the admin workspace
- existing admin mutations and refreshes still work after hydration

## Risks

1. Admin has a client-side workspace router inside `AdminResetPage`.
   Mitigation: keep the client router but pass a server-derived initial payload for the current route only.

2. Admin hooks use sessionStorage and memory caches.
   Mitigation: let initial data seed hook state and cache, while leaving existing cache behavior intact for subsequent visits.

3. Admin auth policy is duplicated between API and server pages.
   Mitigation: extract a shared `isAdminUser` helper from `adminAuth.ts` and use it in both paths.

## Success Criteria

- scoped admin workspace routes are server-gated from the shared cookie auth session
- first visible admin workspace data can render from server-provided initial data
- old admin route-gate loading state is removed for scoped routes
- existing admin API mutations continue to function
- targeted tests and typecheck pass
