# Healie Strict Cutover Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the internal `patient` domain model to `healie` across application code, routes, tests, and the live Supabase schema through a strict breaking cutover.

**Architecture:** The cutover will happen as one coordinated change set. We will first rename the route and feature-module filesystem so imports and URLs line up with the new domain, then update shared role-aware logic and tests, and finally add one forward Supabase migration that renames live schema objects and role constraints in place.

**Tech Stack:** Next.js 16, TypeScript, Node test runner, Supabase/Postgres, CSS modules

---

## File Structure Map

- `app/healie/...`
  Replaces the current healie-facing app route tree under `app/patient/...`.
- `app/api/healie/...`
  Replaces the current healie-facing API route tree under `app/api/patient/...`.
- `src/features/healie/...`
  Replaces the current domain feature package under `src/features/patient/...`.
- `src/shared/lib/authRouting.ts`
  Owns role-aware auth destinations, onboarding destinations, and route allowlists.
- `src/shared/lib/authOtpFlow.ts`
  Owns OTP-specific role routing and account messages.
- `src/shared/lib/videoConsultations.ts`
  Owns role-based consultation paths and ownership enforcement.
- `src/shared/lib/notifications/index.ts`
  Owns notification recipient roles, href generation, and healie-facing email defaults.
- `src/shared/lib/authAccountType.ts`
  Owns account-type parsing and role gate helpers that currently use `patient`.
- `src/features/admin/...`
  Contains admin patient directory/workspace code that must become healie-oriented.
- `src/features/doctor/...`
  Contains doctor patient views that must become healie-oriented.
- `supabase/migrations/<new_timestamp>_rename_patient_domain_to_healie.sql`
  Performs the forward schema cutover in place.

### Task 1: Route Trees And Feature Package Rename

**Files:**
- Modify: `app/patient/**`
- Modify: `app/api/patient/**`
- Modify: `src/features/patient/**`
- Modify: every import site that references `@/src/features/patient/...`
- Test: `src/shared/lib/authRouting.test.ts`

- [ ] **Step 1: Write the failing route expectation test**

```ts
test('untyped legacy sign-ins prefer an existing healie account over the selected doctor tab', async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);

    if (url === '/api/admin/me') {
      return jsonResponse({ authenticated: false });
    }

    if (url === '/api/healie/me?view=route') {
      return jsonResponse({ authenticated: true, profile_complete: true });
    }

    if (url === '/api/doctor/me?view=route') {
      return jsonResponse({ authenticated: true, profile_complete: false });
    }

    throw new Error(`Unexpected fetch: ${url}`);
  });

  try {
    const destination = await resolveAuthenticatedDestination({
      accessToken: 'legacy-access-token',
      userRole: undefined,
      nextPath: '/doctor',
      typeHint: 'doctor',
    });

    assert.equal(destination, '/healie');
  } finally {
    fetchMock.mock.restore();
  }
});
```

- [ ] **Step 2: Run the focused auth-routing test to verify it fails**

Run: `npm test -- src/shared/lib/authRouting.test.ts`
Expected: FAIL because `/api/patient/me?view=route` and `/patient` are still encoded in routing expectations.

- [ ] **Step 3: Rename the route trees and feature package paths**

```bash
mv app/patient app/healie
mv app/api/patient app/api/healie
mv src/features/patient src/features/healie
```

- [ ] **Step 4: Update imports and route strings to the new filesystem paths**

```ts
import { requireAuthenticatedUserFromRequest } from '@/src/features/healie/lib/healieAuth';

const destinationConfig = {
  healie: {
    meEndpoint: '/api/healie/me?view=route',
    authType: 'healie' as const,
    defaultPath: '/healie',
    allowedPrefixes: ['/healie', '/chat', '/eiva-session'],
  },
  doctor: {
    meEndpoint: '/api/doctor/me?view=route',
    authType: 'doctor' as const,
    defaultPath: '/doctor',
    allowedPrefixes: ['/doctor'],
  },
} as const;
```

- [ ] **Step 5: Re-run the focused auth-routing test**

Run: `npm test -- src/shared/lib/authRouting.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add app/healie app/api/healie src/features/healie src/shared/lib/authRouting.ts src/shared/lib/authRouting.test.ts
git commit -m "refactor: rename patient routes and feature package to healie"
```

### Task 2: Shared Role And Auth Domain Conversion

**Files:**
- Modify: `src/shared/lib/authAccountType.ts`
- Modify: `src/shared/lib/authRouting.ts`
- Modify: `src/shared/lib/authOtp.ts`
- Modify: `src/shared/lib/authOtpFlow.ts`
- Modify: `src/features/healie/lib/healieAuth.ts`
- Modify: `src/features/healie/lib/healieServerSession.ts`
- Test: `src/shared/lib/authAccountType.test.ts`
- Test: `src/shared/lib/authRouting.test.ts`

- [ ] **Step 1: Write the failing account-type test**

```ts
test('doctor and healie account gates reject other account types', () => {
  assert.equal(canUseHealieAccount('healie'), true);
  assert.equal(canUseHealieAccount('doctor'), false);
  assert.equal(canUseDoctorAccount('healie'), false);
});
```

- [ ] **Step 2: Run the focused account-type test to verify it fails**

Run: `npm test -- src/shared/lib/authAccountType.test.ts`
Expected: FAIL because `canUseHealieAccount` and `'healie'` do not exist yet.

- [ ] **Step 3: Rename auth/account-role helpers and error types**

```ts
export type AuthAccountType = 'healie' | 'doctor' | 'admin' | null;

export function canUseHealieAccount(role: AuthAccountType): boolean {
  return role === 'healie';
}

export class HealieAuthError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'HealieAuthError';
    this.statusCode = statusCode;
  }
}
```

- [ ] **Step 4: Update OTP/auth routing and copy to use `healie`**

```ts
const allowedPrefixes =
  role === 'doctor' ? ['/doctor'] : ['/healie', '/chat', '/eiva-session'];

const defaultPath = role === 'doctor' ? '/doctor' : '/healie';

return buildOnboardingHref('healie', params.nextPath);
```

- [ ] **Step 5: Re-run the focused auth tests**

Run: `npm test -- src/shared/lib/authAccountType.test.ts src/shared/lib/authRouting.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/shared/lib/authAccountType.ts src/shared/lib/authAccountType.test.ts src/shared/lib/authRouting.ts src/shared/lib/authRouting.test.ts src/shared/lib/authOtp.ts src/shared/lib/authOtpFlow.ts src/features/healie/lib/healieAuth.ts src/features/healie/lib/healieServerSession.ts
git commit -m "refactor: rename patient auth domain to healie"
```

### Task 3: Healie Feature Modules, Components, And Copy

**Files:**
- Modify: `src/features/healie/lib/**`
- Modify: `src/features/healie/components/**`
- Modify: `src/features/healie/hooks/**`
- Modify: `app/healie/**`
- Test: `src/features/healie/lib/healieServerSession.test.ts`
- Test: `src/features/healie/lib/healieDashboardOptions.test.ts`

- [ ] **Step 1: Write the failing feature-domain test**

```ts
test('getHealiePortalInitialState returns the healie dashboard route set', () => {
  const state = getHealiePortalInitialState();

  assert.equal(state.primaryNav[0]?.href, '/healie');
  assert.match(state.primaryNav.map((item) => item.href).join(','), /\/healie\/consultations/);
});
```

- [ ] **Step 2: Run the focused healie feature tests to verify they fail**

Run: `npm test -- src/features/healie/lib/healiePortalInitialState.test.ts src/features/healie/lib/healieDashboardOptions.test.ts`
Expected: FAIL because function names, file names, and hrefs still use patient terminology.

- [ ] **Step 3: Rename feature-module symbols and component/file names**

```ts
export function getHealiePortalInitialState(): HealiePortalInitialState {
  return {
    primaryNav: [
      { label: 'Overview', href: '/healie' },
      { label: 'Consultations', href: '/healie/consultations' },
      { label: 'Chats', href: '/healie/chats' },
      { label: 'Profile', href: '/healie/profile' },
    ],
  };
}
```

- [ ] **Step 4: Update user-facing copy from Patient/Patients to Healie/Healies within the renamed domain**

```ts
throw new HealieAuthError(
  'Please sign in with a healie account to continue.',
  403,
);
```

- [ ] **Step 5: Re-run the focused feature tests**

Run: `npm test -- src/features/healie/lib/healiePortalInitialState.test.ts src/features/healie/lib/healieDashboardOptions.test.ts src/features/healie/lib/healieServerSession.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/features/healie app/healie
git commit -m "refactor: rename patient feature modules to healie"
```

### Task 4: Admin, Doctor, Notifications, And Consultation Cross-Role Updates

**Files:**
- Modify: `src/features/admin/**`
- Modify: `src/features/doctor/**`
- Modify: `app/doctor/patients/**`
- Modify: `app/api/admin/patients/**`
- Modify: `app/api/doctor/patients/**`
- Modify: `src/shared/lib/notifications/index.ts`
- Modify: `src/shared/lib/videoConsultations.ts`
- Test: `src/shared/lib/videoConsultations.test.ts`
- Test: `src/shared/lib/notificationRealtime.test.ts`
- Test: `src/shared/lib/notificationCatalog.test.ts`

- [ ] **Step 1: Write the failing notification/link test**

```ts
test('buildUserNotificationDraftForEvent creates healie appointment requested copy', () => {
  const draft = buildUserNotificationDraftForEvent({
    type: 'appointment_requested',
    recipientRole: 'healie',
    appointmentId: 'appointment-1',
    href: '/healie/consultations/appointment-1',
  });

  assert.equal(draft.href, '/healie/consultations/appointment-1');
});
```

- [ ] **Step 2: Run the focused notification and consultation tests to verify they fail**

Run: `npm test -- src/shared/lib/videoConsultations.test.ts src/shared/lib/notificationRealtime.test.ts src/shared/lib/notificationCatalog.test.ts`
Expected: FAIL because recipient roles, ownership checks, and hrefs still use `patient`.

- [ ] **Step 3: Rename cross-role APIs, symbols, and routes to `healie`**

```ts
export type AppointmentVideoRole = 'healie' | 'doctor';

const consultationRoot =
  params.role === 'doctor' ? '/doctor/consultations' : '/healie/consultations';

if (params.role === 'healie' && appointment.healie_user_id !== params.userId) {
  throw new Error('Appointment does not belong to this healie.');
}
```

- [ ] **Step 4: Update admin and doctor route trees to reflect the new domain language**

```ts
href: `/admin/healies/${params.healieUserId}`
```

```bash
mv app/doctor/patients app/doctor/healies
mv app/api/admin/patients app/api/admin/healies
mv app/api/doctor/patients app/api/doctor/healies
```

- [ ] **Step 5: Re-run the focused cross-role tests**

Run: `npm test -- src/shared/lib/videoConsultations.test.ts src/shared/lib/notificationRealtime.test.ts src/shared/lib/notificationCatalog.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/features/admin src/features/doctor app/doctor/healies app/api/admin/healies app/api/doctor/healies src/shared/lib/notifications/index.ts src/shared/lib/videoConsultations.ts src/shared/lib/videoConsultations.test.ts src/shared/lib/notificationRealtime.test.ts src/shared/lib/notificationCatalog.test.ts
git commit -m "refactor: rename patient cross-role flows to healie"
```

### Task 5: Supabase Schema, Policies, And Storage Cutover

**Files:**
- Create: `supabase/migrations/20260606130000_rename_patient_domain_to_healie.sql`
- Modify: application files that query renamed tables/columns after the migration
- Test: repository search and typecheck verification

- [ ] **Step 1: Write the migration skeleton with explicit rename targets**

```sql
begin;

alter table public.patient_profiles rename to healie_profiles;
alter table public.appointments rename column patient_user_id to healie_user_id;

alter table public.user_notifications
  drop constraint if exists user_notifications_recipient_role_check;

alter table public.user_notifications
  add constraint user_notifications_recipient_role_check
  check (recipient_role in ('healie', 'doctor', 'admin'));

commit;
```

- [ ] **Step 2: Run a repository search to enumerate the remaining schema references before completing the migration**

Run: `rg -n "patient_profiles|patient_user_id|'patient'|/patient|patient-profile-photos" src app supabase`
Expected: a concrete list of remaining identifiers to cover in the migration and code updates.

- [ ] **Step 3: Complete the migration for storage, policies, functions, and indexes**

```sql
alter policy "Patients can view their own appointment video rooms"
  on public.appointment_video_rooms
  rename to "Healies can view their own appointment video rooms";

update storage.buckets
set id = 'healie-profile-photos',
    name = 'healie-profile-photos'
where id = 'patient-profile-photos';
```

- [ ] **Step 4: Update code to query the renamed schema objects**

```ts
const { data, error } = await supabaseServer
  .from('healie_profiles')
  .select('user_id, consent_to_ai, consent_to_data_processing, date_of_birth, gender, gender_self_describe, phone_number, photo_path, created_at, updated_at')
  .eq('user_id', userId)
  .maybeSingle();
```

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260606130000_rename_patient_domain_to_healie.sql src
git commit -m "feat: add healie schema cutover migration"
```

### Task 6: Full Verification And Rename Sweep

**Files:**
- Modify: any files surfaced by verification fallout
- Test: whole-project validation

- [ ] **Step 1: Run the full repo sweep for old domain terms**

Run: `rg -n --glob '!docs/superpowers/specs/*' --glob '!docs/superpowers/plans/*' "\\bpatient\\b|\\bpatients\\b|\\bPatient\\b|\\bPatients\\b" app src supabase`
Expected: no remaining live-code matches, or only explicitly accepted historical migration references.

- [ ] **Step 2: Run static validation**

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 3: Run the full test suite**

Run: `npm test`
Expected: PASS, or only unrelated pre-existing failures that are documented clearly in the closeout.

- [ ] **Step 4: Fix any fallout and re-run validation until stable**

```bash
npm run typecheck
npm test
```

- [ ] **Step 5: Final commit**

```bash
git add app src supabase
git commit -m "refactor: complete healie strict cutover"
```
