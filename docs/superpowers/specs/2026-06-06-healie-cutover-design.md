# Healie Strict Cutover Design

## Goal

Rename the internal `patient` domain model to `healie` across the entire SheHealy codebase as a strict breaking cutover.

The final system should use:

- `healie` for singular internal identifiers
- `healies` for plural internal identifiers
- `Healie` and `Healies` for user-facing singular and plural copy

This rename includes application code, file and folder names, routes, API namespaces, auth/account-role handling, Supabase schema objects, storage configuration, tests, and supporting utilities.

## Approved Direction

The approved approach is an atomic app rename plus one new database migration.

That means:

1. Rename all live code references from `patient` to `healie` in the app and shared libraries.
2. Add one new Supabase migration that converts the current live schema from `patient` naming to `healie` naming in place.
3. Do not preserve backward compatibility for old `patient` routes, role values, or internal identifiers.
4. Do not rewrite previously applied migration history in a way that would make the migration chain unsafe.

## Scope

This work includes:

- `app/patient/...` route tree and related API endpoints under `app/api/patient/...`
- `src/features/patient/...` feature modules, hooks, components, styles, tests, and helpers
- shared auth, routing, notifications, video consultation, and directory logic that branches on `patient`
- doctor and admin features that reference patients in routes, identifiers, copy, or data contracts
- Supabase migrations, policies, constraints, storage buckets, SQL helpers, and schema objects that still use `patient`
- test fixtures, assertions, route expectations, and role/account-type coverage

This work does not include:

- preserving old `/patient` or `/api/patient` paths
- a temporary compatibility layer for old role values
- a database reset or parallel schema model

## Naming Rules

The rename should follow consistent forms:

- `patient` -> `healie`
- `patients` -> `healies`
- `Patient` -> `Healie`
- `Patients` -> `Healies`
- `PATIENT` -> `HEALIE` only where all-caps identifiers are semantically required

For compound identifiers:

- `patient_user_id` -> `healie_user_id`
- `patientProfile` -> `healieProfile`
- `PatientAuthPage` -> `HealieAuthPage`
- `/patient/consultations` -> `/healie/consultations`

Where a phrase is role-like rather than person-like, the final wording should still align with the new domain. For example:

- auth role `'patient'` -> `'healie'`
- account type `'patient'` -> `'healie'`
- recipient role `'patient'` -> `'healie'`

## Application Architecture Changes

### Route And File-System Rename

The Next.js route tree should be renamed to reflect the new domain:

- `app/patient/...` becomes `app/healie/...`
- `app/api/patient/...` becomes `app/api/healie/...`

Any code that builds URLs, redirects, route guards, breadcrumbs, or notification links must switch to the new `healie` paths in the same change set.

### Feature Module Rename

The patient feature package becomes the healie feature package:

- `src/features/patient/...` becomes `src/features/healie/...`

Modules, component names, hooks, helper names, cache utilities, and CSS module pairings should all move with the rename so imports remain coherent.

Examples:

- `patientAuth.ts` -> `healieAuth.ts`
- `usePatientDashboardData` -> `useHealieDashboardData`
- `PatientPortalPage.tsx` -> `HealiePortalPage.tsx`

### Shared Logic Updates

Shared libraries that currently encode `patient` as a hard-coded branch must be updated to use `healie`.

High-risk areas include:

- auth account-type parsing
- auth redirect routing
- OTP flows
- notification recipient roles
- video consultation role checks
- admin and doctor cross-role pages
- storage helpers
- cache keys and lookup helpers

The code should not rely on shallow string replacement alone. Each branch that currently assumes `patient` semantics should be reviewed so the renamed behavior is still correct.

## Database Migration Strategy

One new Supabase migration will perform the schema cutover in place.

### Migration Responsibilities

The migration should:

- rename columns such as `patient_user_id` to `healie_user_id`
- rename tables, indexes, constraints, and policies where Postgres allows safe in-place renames
- update CHECK constraints and other SQL validation that currently allow or require `'patient'`
- recreate policies, functions, or views whose SQL bodies contain `patient` string literals or identifier references
- rename storage buckets and path conventions such as `patient-profile-photos` and `patient/...`
- update any SQL helpers or triggers that reference `patient_profiles`, `patient` routes, or `patient` role values

### Migration History Policy

Existing historical migrations may still contain `patient` in filenames or original SQL text where that reflects how the schema was created in the past.

We will not rewrite already-applied migration history just to remove the old term from archival files. Instead, the new migration will convert the live schema to the new `healie` shape. Historical migration files may be renamed only if doing so is known to be safe for this repository's migration workflow, but the default assumption is to leave history intact and express the cutover through a new forward migration.

### Storage And Policy Updates

Storage configuration is part of the strict cutover and must end in `healie` naming.

That includes:

- bucket identifiers
- storage folder prefixes
- storage RLS policies
- any code constructing upload or download paths

The migration must leave storage authorization rules functionally equivalent after the rename.

## Error Handling And Safety

The biggest failure mode is partial renaming across layers.

Examples:

- code emits role `'healie'` while the database still checks for `'patient'`
- routes move to `/healie/...` while notifications still link to `/patient/...`
- auth logic expects `healie` account types while existing constraints still accept only `patient`

To reduce this risk, implementation should be treated as one coordinated change set with no compatibility bridge. The rename in code and the forward migration must land together.

Where a straightforward rename would make failures opaque, the implementation should prefer explicit checks and typed handling over silent fallthrough behavior. This is especially important in:

- auth session loading
- route access control
- notification dispatch
- appointment ownership checks
- admin and doctor workspace queries
- storage upload and retrieval paths

## Testing And Verification

Verification should happen in several passes.

### Repository Sweeps

Run targeted searches to confirm live code no longer uses `patient` where the strict cutover requires `healie`.

Sweeps should cover:

- `app/`
- `src/`
- `supabase/`
- relevant tests and support files

Any remaining `patient` matches should be reviewed individually and either removed or explicitly justified as immutable historical migration context.

### Validation Commands

At minimum, run:

1. `npm run typecheck`
2. targeted tests covering renamed auth, routing, notifications, admin, doctor, and healie flows

If unrelated pre-existing failures exist, they must be called out clearly rather than attributed to the rename.

### High-Risk Manual Checks

Perform focused sanity checks on:

- healie sign-in and onboarding routing
- healie dashboard and navigation
- healie consultations, reports, profile, and chats
- EIVA session and chat entry points that depend on healie auth
- doctor-to-healie views
- admin healie directory and detail workspace paths
- notification links and recipient-role behavior

## Implementation Order

The expected execution order is:

1. Rename route trees, feature folders, modules, and imports.
2. Rename shared role/account-type/domain identifiers in application code.
3. Update tests and fixtures to match `healie` naming.
4. Add the forward Supabase migration for schema, role, policy, and storage conversion.
5. Run repository sweeps and validation commands.
6. Fix any rename fallout until the cutover is internally consistent.

## Out Of Scope

This design does not include:

- introducing redirects from old patient routes
- keeping `'patient'` as an accepted alias in auth or schema logic
- shipping a mixed model where both `patient` and `healie` coexist long-term
- resetting the database instead of migrating it

## Success Criteria

The cutover is successful if:

- live application code uses `healie` and `healies` instead of `patient` and `patients`
- user-facing singular and plural copy use `Healie` and `Healies`
- routes and API namespaces no longer use `/patient`
- auth, notifications, admin, doctor, and consultation logic all recognize `healie` as the internal role
- the database schema and storage configuration no longer require `patient` to function
- validation passes, or any unrelated failures are clearly identified
