# Healer Cookie Auth Design

## Goal

Migrate the healer portal from sessionStorage-only Supabase auth to cookie-backed auth so the server can read the session and load high-traffic healer pages with initial data before client hydration.

First rollout scope:

- `/healer`
- `/healer/appointments`
- `/healer/healies`
- `/healer/availability`

Out of scope for this slice:

- healer onboarding
- consultation detail and prescription history
- healer profile
- notifications page
- reschedule flow
- healie and admin portals

## Problem

Today the healer portal depends on a browser-only session stored in `sessionStorage`. Because the server cannot read that session:

- healer route access checks happen after client boot
- healer pages fetch data in `useEffect`
- users wait through a route gate and then a page data load
- local development can amplify this with duplicate mount/fetch behavior

This keeps first-load performance poor even when the underlying API work is improved.

## Proposed Approach

### 1. Shared auth foundation

Replace browser-side Supabase auth persistence with a cookie-backed session approach that allows both browser and server code to access the current session.

Requirements:

- browser sign-in still works with Supabase auth
- sign-out clears the shared session correctly
- the server can resolve the current authenticated user for healer routes
- the new plumbing is reusable later for healie and admin

### 2. Healer server auth helpers

Add healer-focused server helpers that:

- read the current authenticated user from the request or server context
- verify the user is a healer
- determine whether the healer profile is complete
- return redirect targets for signed-out, wrong-role, or incomplete-onboarding cases

These helpers should be usable from server components and route handlers.

### 3. Server-loaded healer pages

Convert the four high-traffic healer pages so they no longer depend on client-only bootstrapping for their initial state.

Per route:

- resolve healer auth on the server
- redirect on the server if auth is invalid or onboarding is incomplete
- load initial page data on the server
- pass initial data into the existing client page component

The current interactive client logic should remain in place where practical. This keeps the migration focused on first-load behavior instead of rewriting the full UI.

## Route-by-Route Design

### `/healer`

- server resolves current healer session
- server loads healer profile summary and dashboard data
- page passes `initialHealer` and `initialDashboard` into `HealerPortalPage`
- client component uses initial props as hydrated state and only refetches when needed after mutations

### `/healer/appointments`

- server resolves current healer session
- server loads `HealerAppointmentsIndexResponse`
- page passes `initialAppointmentsData` into `HealerAppointmentsPage`
- existing client filtering, menus, and status updates stay client-side

### `/healer/healies`

- server resolves current healer session
- server loads assigned healie roster
- page passes `initialHealies` into `HealerHealiesPage`
- existing client search, sort, and action menu behavior stays client-side

### `/healer/availability`

- server resolves current healer session
- server loads availability slots and recurring rule
- page passes initial availability payload into `HealerAvailabilityPage`
- create/update/block interactions keep using existing API mutations

## Component Boundary Strategy

We should prefer additive changes over rewrites:

- keep page components as client components for now
- extend them with optional `initial*` props
- initialize local state from those props
- avoid automatic mount refetch when valid initial data is already present

This keeps behavior stable and reduces migration risk.

## Data Flow

### Before

1. browser boots route
2. `RequireAuthenticatedSession` checks browser session
3. route/profile verification fetch runs
4. page mounts
5. page data fetch runs
6. page renders real content

### After

1. server reads healer session from cookies
2. server validates role and onboarding state
3. server loads page data
4. server renders page with initial props
5. client hydrates interactive behavior

## Error Handling

Server-side rules:

- no session: redirect to healer auth
- wrong role: redirect to correct destination
- incomplete onboarding: redirect to healer onboarding
- page data failure: render the same page-level error surface the client would have shown

Client-side rules:

- mutations still use current API routes and error handling
- post-mutation refresh can stay client-driven in this slice

## Testing Strategy

### Regression tests

Add focused tests for:

- server-side healer auth resolution from cookie-backed session state
- redirect behavior for missing session and incomplete onboarding
- page components accepting initial props without forcing an immediate first-load fetch

### Verification

Run:

- targeted tests for new auth/session helpers
- existing healer-related regression tests
- `npm run typecheck`

Manual verification:

- signed-in healer lands directly on populated pages for the four scoped routes
- signed-out user is redirected before the page boots
- incomplete healer is redirected to onboarding
- existing healer mutations still work

## Risks

1. Supabase cookie persistence may affect current auth expectations in other areas.
   Mitigation: keep the rollout healer-first at the route level, but make the plumbing shared and verify existing auth flows before expanding scope.

2. Existing client pages may assume data always arrives asynchronously.
   Mitigation: add optional initial props and preserve current state shape rather than rewriting component logic.

3. Mixed server/client auth paths can drift.
   Mitigation: centralize healer session and redirect logic in shared helpers used by both route handlers and server pages where possible.

## Success Criteria

- the four scoped healer routes render initial content from the server
- those routes no longer depend on client-only route gating for first paint
- first-load loading states are reduced or eliminated for signed-in healers
- existing healer interactions continue to function
- the auth/session foundation is reusable for healie and admin later
