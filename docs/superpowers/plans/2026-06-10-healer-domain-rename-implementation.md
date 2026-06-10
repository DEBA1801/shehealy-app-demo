# Healer Domain Rename Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the internal and external `doctor` domain model to `healer` across application code, URLs, tests, assets, and the live Supabase schema without leaving mixed terminology behind.

**Architecture:** Execute this as a staged full cutover with compatibility where it materially reduces rollout risk. First rename the filesystem route and feature-module surface so imports and public URLs align, then update shared libraries and admin/healie references, and finally add one forward Supabase migration that renames schema objects, columns, indexes, constraints, and helper functions in place.

**Tech Stack:** Next.js 16, TypeScript, Node test runner, Supabase/Postgres, CSS modules

---

## File Structure Map

- `app/healer/**`
  Replaces the current practitioner route tree under `app/doctor/**`.
- `app/api/healer/**`
  Replaces the current practitioner API surface under `app/api/doctor/**`.
- `app/healie/healers/**`
  Replaces the public healie-facing browse routes under `app/healie/doctors/**`.
- `app/api/healie/healers/**`
  Replaces healie-facing browse and photo APIs under `app/api/healie/doctors/**`.
- `src/features/healer/**`
  Replaces the current domain package under `src/features/doctor/**`.
- `src/shared/lib/**`
  Contains shared schema/query helpers, auth routing, notifications, consultations, and utility modules that currently encode `doctor_*` identifiers.
- `src/features/admin/**`
  Contains admin dashboards, payout flows, review workflows, and patient workspaces that currently reference the doctor domain.
- `src/features/healie/**`
  Contains healie browse, booking, consultation, and profile flows that currently reference doctor routes, types, and copy.
- `supabase/migrations/20260610120000_rename_doctor_domain_to_healer.sql`
  Performs the forward schema cutover in place, plus any temporary compatibility shims required for deployment safety.

### Task 1: Route Trees, Feature Package Paths, And Public URL Rename

**Files:**
- Modify: `app/doctor/**`
- Modify: `app/api/doctor/**`
- Modify: `app/healie/doctors/**`
- Modify: `app/api/healie/doctors/**`
- Modify: `src/features/doctor/**`
- Modify: every import site that references `@/src/features/doctor/...`
- Test: `src/shared/lib/authRouting.test.ts`
- Test: `src/shared/lib/videoConsultations.test.ts`

- [ ] **Step 1: Write the failing route expectation test**

```ts
test('doctor-facing authenticated routes resolve to healer URLs', async () => {
  const destination = await resolveAuthenticatedDestination({
    accessToken: 'role-token',
    userRole: 'doctor',
    nextPath: '/doctor/appointments',
    typeHint: 'doctor',
  });

  assert.equal(destination, '/healer');
});
```

- [ ] **Step 2: Run the focused route tests to verify they fail**

Run: `npm test -- src/shared/lib/authRouting.test.ts src/shared/lib/videoConsultations.test.ts`
Expected: FAIL because `/doctor` and `/healie/doctors` are still encoded in route helpers and expectations.

- [ ] **Step 3: Rename the route trees and feature package paths**

```bash
mv app/doctor app/healer
mv app/api/doctor app/api/healer
mv app/healie/doctors app/healie/healers
mv app/api/healie/doctors app/api/healie/healers
mv src/features/doctor src/features/healer
```

- [ ] **Step 4: Update imports and route strings to the new filesystem paths**

```ts
import { requireAuthenticatedHealer } from '@/src/features/healer/lib/healerAuth';

const roleDestinationConfig = {
  healie: '/healie',
  doctor: '/healer',
} as const;

export const HEALIE_HEALER_LIST_PATH = '/healie/healers';
```

- [ ] **Step 5: Add route compatibility for old public URLs where needed**

```ts
import { redirect } from 'next/navigation';

export default function LegacyDoctorPage() {
  redirect('/healer');
}
```

- [ ] **Step 6: Re-run the focused route tests**

Run: `npm test -- src/shared/lib/authRouting.test.ts src/shared/lib/videoConsultations.test.ts`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add app/healer app/api/healer app/healie/healers app/api/healie/healers src/features/healer src/shared/lib/authRouting.ts src/shared/lib/authRouting.test.ts src/shared/lib/videoConsultations.ts src/shared/lib/videoConsultations.test.ts
git commit -m "refactor: rename doctor routes and feature package to healer"
```

### Task 2: Shared Libraries, Query Helpers, And Copy Rename

**Files:**
- Modify: `src/shared/lib/doctors.ts`
- Modify: `src/shared/lib/doctorName.ts`
- Modify: `src/shared/lib/doctorPhotos.ts`
- Modify: `src/shared/lib/doctorRecurringAvailability.ts`
- Modify: `src/shared/lib/doctorSlotWindow.ts`
- Modify: `src/shared/lib/appointments.ts`
- Modify: `src/shared/lib/appointmentCancellation*.ts`
- Modify: `src/shared/lib/authOtp*.ts`
- Modify: `src/shared/lib/notifications/**`
- Modify: `src/shared/components/video/DoctorVideoPrescriptionDrawer.tsx`
- Test: `src/shared/lib/authOtp.test.ts`
- Test: `src/shared/lib/appointmentCancellation.test.ts`
- Test: `src/shared/lib/notificationCatalog.test.ts`

- [ ] **Step 1: Write the failing shared-copy test**

```ts
test('doctor cancellation copy now addresses the healer role', () => {
  assert.equal(
    buildAppointmentCancellationMessage({
      cancelledByRole: 'doctor',
      consultationLabel: 'Consultation',
    }),
    'Consultation was cancelled by your healer.'
  );
});
```

- [ ] **Step 2: Run the focused shared-library tests to verify they fail**

Run: `npm test -- src/shared/lib/authOtp.test.ts src/shared/lib/appointmentCancellation.test.ts src/shared/lib/notificationCatalog.test.ts`
Expected: FAIL because helper names, visible copy, and route targets still use `doctor`.

- [ ] **Step 3: Rename shared modules, exports, and visible strings**

```ts
export function formatHealerDisplayName(fullName: string | null | undefined, fallback = 'SheHealy healer') {
  return normalizedName;
}

return `${params.consultationLabel} was cancelled by your healer.`;
```

- [ ] **Step 4: Update all shared query builders and href generators to the healer domain**

```ts
const practitionerProfileTable = 'healer_profiles';

href: '/healer/consultations/appointment-1',
adminHref: `/admin/healers/${params.healerUserId}`,
```

- [ ] **Step 5: Re-run the focused shared-library tests**

Run: `npm test -- src/shared/lib/authOtp.test.ts src/shared/lib/appointmentCancellation.test.ts src/shared/lib/notificationCatalog.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/shared/lib src/shared/components/video
git commit -m "refactor: rename shared doctor helpers and copy to healer"
```

### Task 3: Healer Workspace And Cross-Feature References

**Files:**
- Modify: `src/features/healer/**`
- Modify: `src/features/healie/**`
- Modify: `src/features/admin/**`
- Modify: `app/admin/**`
- Modify: `app/healie/**`
- Test: `src/features/healer/components/DoctorEarningsPage.copy.test.ts`
- Test: `src/features/admin/lib/adminDoctorReviewPage.test.ts`
- Test: `src/features/healie/lib/healiePortalInitialState.test.ts`

- [ ] **Step 1: Write the failing workspace test**

```ts
test('healie listing routes point to healer pages', () => {
  const listing = getHealieDirectoryCardLink('user-1');
  assert.equal(listing, '/healie/healers/user-1');
});
```

- [ ] **Step 2: Run the focused feature tests to verify they fail**

Run: `npm test -- src/features/healer/components/DoctorEarningsPage.copy.test.ts src/features/admin/lib/adminDoctorReviewPage.test.ts src/features/healie/lib/healiePortalInitialState.test.ts`
Expected: FAIL because the feature packages still expose `Doctor*` components, admin links still point to `/admin/doctors`, and healie browse flows still target `/healie/doctors`.

- [ ] **Step 3: Rename feature modules, component exports, CSS selectors, and route references**

```ts
export function HealerPortalPage() {
  return <section aria-label="Healer workspace">{/* ... */}</section>;
}

const reviewHref = `/admin/healers/${healerUserId}`;
const listingHref = `/healie/healers/${healerId}`;
```

- [ ] **Step 4: Update admin dashboards and payout/review flows to healer terminology**

```ts
label: 'Top Earning Healers',
helperText: 'Gross collection by healer',
ctaLabel: 'Review healer profile',
```

- [ ] **Step 5: Re-run the focused feature tests**

Run: `npm test -- src/features/healer/components/DoctorEarningsPage.copy.test.ts src/features/admin/lib/adminDoctorReviewPage.test.ts src/features/healie/lib/healiePortalInitialState.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/features/healer src/features/healie src/features/admin app/admin app/healie
git commit -m "refactor: rename healer-facing feature modules and admin references"
```

### Task 4: Supabase Schema Rename And Compatibility Migration

**Files:**
- Create: `supabase/migrations/20260610120000_rename_doctor_domain_to_healer.sql`
- Modify: `src/shared/lib/healieRoleMigration.test.ts`
- Modify: `src/shared/lib/userNotificationsMigration.test.ts`
- Modify: migration smoke tests that assert table names or constraints
- Test: `src/shared/lib/healieRoleMigration.test.ts`
- Test: `src/shared/lib/userNotificationsMigration.test.ts`
- Test: any migration-specific rename tests touched by the new schema object names

- [ ] **Step 1: Write the failing migration assertion test**

```ts
test('doctor schema objects are renamed to healer objects', async () => {
  const sql = await readMigration('rename_doctor_domain_to_healer');

  assert.match(sql, /alter table public\.doctor_profiles rename to healer_profiles/i);
  assert.match(sql, /rename column doctor_user_id to healer_user_id/i);
  assert.match(sql, /create or replace view public\.doctor_profiles as select \* from public\.healer_profiles/i);
});
```

- [ ] **Step 2: Run the focused migration tests to verify they fail**

Run: `npm test -- src/shared/lib/healieRoleMigration.test.ts src/shared/lib/userNotificationsMigration.test.ts`
Expected: FAIL because no doctor-to-healer migration exists yet and current tests do not assert the compatibility layer.

- [ ] **Step 3: Author the forward schema migration with explicit renames**

```sql
alter table public.doctor_profiles rename to healer_profiles;
alter table public.appointments rename column doctor_user_id to healer_user_id;
alter index if exists public.appointments_doctor_user_id_idx rename to appointments_healer_user_id_idx;
alter table public.doctor_payout_batches rename to healer_payout_batches;
```

- [ ] **Step 4: Add temporary compatibility shims for old readers where safe**

```sql
create or replace view public.doctor_profiles as
select * from public.healer_profiles;

create or replace function public.doctor_directory_summary()
returns setof public.healer_profiles
language sql
as $$
  select * from public.healer_profiles;
$$;
```

- [ ] **Step 5: Update application table and column references to the renamed schema**

```ts
const practitionerTable = 'healer_profiles';

.select('id, healer_user_id, starts_at, ends_at, status')
.eq('healer_user_id', healerUserId)
```

- [ ] **Step 6: Re-run the focused migration tests**

Run: `npm test -- src/shared/lib/healieRoleMigration.test.ts src/shared/lib/userNotificationsMigration.test.ts`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations src/shared/lib
git commit -m "feat: rename doctor schema objects to healer"
```

### Task 5: Asset, Documentation, And Whole-Repo Verification Sweep

**Files:**
- Modify: `public/**` assets that are public-facing and include `doctor` in their filename
- Modify: `docs/**` references that must reflect the new terminology
- Modify: `package-lock.json` only if path snapshots or generated entries change
- Test: repo-wide grep and full type/test verification

- [ ] **Step 1: Write the failing repository guard test**

```ts
test('no public-facing doctor terminology remains in app or src routes', async () => {
  const output = await repoSearch('Doctors|/doctor|/healie/doctors', ['app', 'src']);
  assert.equal(output.trim(), '');
});
```

- [ ] **Step 2: Run the focused search command to verify it fails**

Run: `rg -n "Doctors|/doctor|/healie/doctors" app src`
Expected: FAIL with remaining references that must be renamed or explicitly redirected.

- [ ] **Step 3: Rename public-facing assets and update their import/call sites**

```bash
mv public/images/auth/doctor-login.png public/images/auth/healer-login.png
```

```ts
const healerLoginIllustration = '/images/auth/healer-login.png';
```

- [ ] **Step 4: Update docs and clean up stale route strings**

```md
- `/healer`
- `/healie/healers`
- `healer_profiles`
```

- [ ] **Step 5: Run full verification**

Run: `npm run typecheck`
Expected: PASS

Run: `npm test`
Expected: PASS

Run: `rg -n --hidden --glob '!.git' --glob '!node_modules' --glob '!.next' "Doctors|doctors|Doctor|doctor" app src supabase lib public`
Expected: Only intentional compatibility shims or legacy migration-history files remain.

- [ ] **Step 6: Commit**

```bash
git add app src supabase public docs
git commit -m "chore: finish healer rename verification sweep"
```
