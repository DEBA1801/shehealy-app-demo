# Patient Cookie Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the patient portal's first-load auth and key page data for `/patient`, `/patient/consultations`, `/patient/doctors`, and `/patient/profile` from client-only session bootstrapping to cookie-readable server rendering.

**Architecture:** Reuse the shared cookie-backed Supabase browser storage and server cookie parsing helpers created by the doctor cookie-auth work. Add patient-specific server helpers that read the mirrored session cookie, verify the authenticated Supabase user, enforce patient access controls, check patient onboarding/profile completion, and return server redirect decisions. Convert the patient page entries into server-gated shells and hydrate existing client components with additive initial props where those components currently fetch after mount.

**Tech Stack:** Next.js App Router, React client/server components, TypeScript, Supabase JS, Node test runner, existing patient portal data loaders in `src/features/patient/lib/patientPortal.ts`, existing patient auth helpers in `src/features/patient/lib/patientAuth.ts`.

---

## File Map

- `src/shared/lib/supabaseCookieStorage.ts`
  - Reuse existing cookie-backed browser storage from the doctor implementation. Do not create a second cookie name or patient-only storage adapter.
- `src/shared/lib/serverSupabaseSession.ts`
  - Reuse existing server cookie parsing helper for extracting the Supabase access token.
- `src/features/patient/lib/patientServerSession.ts`
  - New patient-specific server helper layer for authenticated user resolution, admin-control enforcement, onboarding checks, consultation-profile checks, and redirect decisions.
- `src/features/patient/lib/patientServerSession.test.ts`
  - Tests for signed-out, incomplete-onboarding, suspended-account, complete-patient, and consultation-profile redirect outcomes.
- `src/features/patient/lib/patientPortalInitialState.ts`
  - New pure helper module for "has usable initial data" checks so the initial-prop guards are testable without a React test harness.
- `src/features/patient/lib/patientPortalInitialState.test.ts`
  - Tests covering dashboard and consultations initial-data guards.
- `src/features/patient/hooks/usePatientDashboardData.ts`
  - Accept optional initial dashboard data and skip the first client fetch when it is present.
- `src/features/patient/hooks/usePatientConsultationsIndexData.ts`
  - Accept optional initial consultations index data and skip the first client fetch when it is present.
- `src/features/patient/components/PatientPortalPage.tsx`
  - Accept `initialDashboard`; pass it into `usePatientDashboardData`.
- `src/features/patient/components/PatientConsultationsIndexPage.tsx`
  - Accept `initialConsultations`; pass it into `usePatientConsultationsIndexData`.
- `src/features/patient/components/PatientProfilePage.tsx`
  - Accept `initialPatientMe`; use it as initial state for the `/api/patient/me` payload, while keeping existing save/update behavior client-side.
- `app/patient/page.tsx`
  - Convert to async server page that resolves patient auth, loads dashboard data, and renders `PatientPortalPage` with initial props.
- `app/patient/consultations/page.tsx`
  - Convert to async server page that resolves patient auth and loads `PatientConsultationsIndexData`.
- `app/patient/doctors/page.tsx`
  - Convert to async server page that resolves patient auth before rendering the existing server-rendered doctor listing.
- `app/patient/profile/page.tsx`
  - Convert the inner content to use patient server auth and pass initial profile/session data to `PatientProfilePage`.

### Task 1: Add Patient Server Auth Resolution And Redirect Decisions

**Files:**
- Create: `src/features/patient/lib/patientServerSession.ts`
- Test: `src/features/patient/lib/patientServerSession.test.ts`

- [ ] **Step 1: Write the failing patient server session tests**

Create `src/features/patient/lib/patientServerSession.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getPatientConsultationProfileRedirectTarget,
  getPatientPortalRedirectTarget,
  hasCompletedPatientProfile,
} from '@/src/features/patient/lib/patientServerSession';

test('hasCompletedPatientProfile returns false for null profiles', () => {
  assert.equal(hasCompletedPatientProfile(null), false);
});

test('patient routes redirect signed-out users to patient auth', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient',
      authenticated: false,
      profileComplete: false,
      accessSuspended: false,
    }),
    '/auth?next=%2Fpatient'
  );
});

test('patient routes redirect incomplete patients to onboarding', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient/consultations',
      authenticated: true,
      profileComplete: false,
      accessSuspended: false,
    }),
    '/patient/onboarding?next=%2Fpatient%2Fconsultations'
  );
});

test('patient routes redirect suspended patients to auth', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient',
      authenticated: true,
      profileComplete: true,
      accessSuspended: true,
    }),
    '/auth?next=%2Fpatient'
  );
});

test('patient routes allow complete active patients through', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient/doctors',
      authenticated: true,
      profileComplete: true,
      accessSuspended: false,
    }),
    null
  );
});

test('consultation profile routes redirect incomplete consultation profiles to profile page', () => {
  assert.equal(
    getPatientConsultationProfileRedirectTarget({
      nextPath: '/patient/doctors',
      consultationProfileComplete: false,
    }),
    '/patient/profile?next=%2Fpatient%2Fdoctors'
  );
});

test('consultation profile routes allow complete consultation profiles through', () => {
  assert.equal(
    getPatientConsultationProfileRedirectTarget({
      nextPath: '/patient/doctors',
      consultationProfileComplete: true,
    }),
    null
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/patient/lib/patientServerSession.test.ts`

Expected: FAIL because `src/features/patient/lib/patientServerSession.ts` does not exist yet.

- [ ] **Step 3: Implement patient server auth helpers**

Create `src/features/patient/lib/patientServerSession.ts`:

```ts
import 'server-only';

import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';

import { supabaseServer } from '@/lib/supabase-server';
import { getEffectivePatientAdminControls } from '@/src/features/patient/lib/patientAdminControls';
import {
  getPatientConsultationProfileStatus,
  getPatientFullNameFromUser,
  getPatientProfileByUserId,
  type PatientProfileRecord,
} from '@/src/features/patient/lib/patientAuth';
import { getAccessTokenFromRequestCookies } from '@/src/shared/lib/serverSupabaseSession';

type PatientServerSession = {
  user: User;
  profile: PatientProfileRecord;
  fullName: string | null;
  consultationProfileComplete: boolean;
};

function buildPatientAuthHref(nextPath: string): string {
  return `/auth?next=${encodeURIComponent(nextPath)}`;
}

function buildPatientOnboardingHref(nextPath: string): string {
  return `/patient/onboarding?next=${encodeURIComponent(nextPath)}`;
}

export function hasCompletedPatientProfile(
  profile: PatientProfileRecord | null
): boolean {
  return Boolean(profile);
}

export function getPatientPortalRedirectTarget(input: {
  nextPath: string;
  authenticated: boolean;
  profileComplete: boolean;
  accessSuspended: boolean;
}): string | null {
  if (!input.authenticated || input.accessSuspended) {
    return buildPatientAuthHref(input.nextPath);
  }

  if (!input.profileComplete) {
    return buildPatientOnboardingHref(input.nextPath);
  }

  return null;
}

export function getPatientConsultationProfileRedirectTarget(input: {
  nextPath: string;
  consultationProfileComplete: boolean;
}): string | null {
  if (input.consultationProfileComplete) {
    return null;
  }

  return `/patient/profile?next=${encodeURIComponent(input.nextPath)}`;
}

export async function requirePatientPageSession(
  nextPath: string
): Promise<PatientServerSession> {
  const accessToken = await getAccessTokenFromRequestCookies();

  if (!accessToken) {
    redirect(buildPatientAuthHref(nextPath));
  }

  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    redirect(buildPatientAuthHref(nextPath));
  }

  const user = data.user;
  const [profile, adminControls] = await Promise.all([
    getPatientProfileByUserId(user.id),
    getEffectivePatientAdminControls(user.id),
  ]);

  const redirectTarget = getPatientPortalRedirectTarget({
    nextPath,
    authenticated: true,
    profileComplete: hasCompletedPatientProfile(profile),
    accessSuspended: adminControls.access_status === 'suspended',
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  const fullName = getPatientFullNameFromUser(user);
  const consultationStatus = getPatientConsultationProfileStatus({
    fullName,
    profile,
  });

  return {
    user,
    profile: profile as PatientProfileRecord,
    fullName,
    consultationProfileComplete: consultationStatus.complete,
  };
}

export async function requirePatientConsultationProfile(
  nextPath: string
): Promise<PatientServerSession> {
  const session = await requirePatientPageSession(nextPath);
  const redirectTarget = getPatientConsultationProfileRedirectTarget({
    nextPath,
    consultationProfileComplete: session.consultationProfileComplete,
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  return session;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/patient/lib/patientServerSession.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/patient/lib/patientServerSession.ts src/features/patient/lib/patientServerSession.test.ts
git commit -m "feat: add patient server session resolution"
```

### Task 2: Add Testable Initial-State Guards For Patient Pages

**Files:**
- Create: `src/features/patient/lib/patientPortalInitialState.ts`
- Test: `src/features/patient/lib/patientPortalInitialState.test.ts`

- [ ] **Step 1: Write the failing initial-state guard tests**

Create `src/features/patient/lib/patientPortalInitialState.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  hasInitialPatientConsultationsData,
  hasInitialPatientDashboardData,
  hasInitialPatientMeData,
} from '@/src/features/patient/lib/patientPortalInitialState';

test('dashboard guard requires a complete patient dashboard payload', () => {
  assert.equal(hasInitialPatientDashboardData(null), false);
  assert.equal(
    hasInitialPatientDashboardData({
      user: { id: 'patient-1', email: 'p@example.com', full_name: 'Patient One' },
      profile_complete: true,
      counts: {
        assessments: 0,
        chats: 0,
        appointments: 0,
        upcoming_appointments: 0,
        past_appointments: 0,
      },
      recent_assessments: [],
      recent_chats: [],
      upcoming_appointments: [],
      upcoming_appointments_has_more: false,
      past_appointments_preview: [],
      past_appointments_has_more: false,
      recent_activity: [],
      recent_activity_has_more: false,
    }),
    true
  );
});

test('consultations guard accepts an index response with both buckets', () => {
  assert.equal(hasInitialPatientConsultationsData(null), false);
  assert.equal(
    hasInitialPatientConsultationsData({
      upcoming_appointments: {
        items: [],
        total: 0,
        has_more: false,
        next_offset: null,
      },
      past_appointments: {
        items: [],
        total: 0,
        has_more: false,
        next_offset: null,
      },
      total_appointments: 0,
    }),
    true
  );
});

test('patient me guard requires authenticated true', () => {
  assert.equal(hasInitialPatientMeData(null), false);
  assert.equal(
    hasInitialPatientMeData({
      authenticated: true,
      profile_complete: true,
      consultation_profile_complete: true,
    }),
    true
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/patient/lib/patientPortalInitialState.test.ts`

Expected: FAIL because `src/features/patient/lib/patientPortalInitialState.ts` does not exist yet.

- [ ] **Step 3: Implement pure initial-state guard helpers**

Create `src/features/patient/lib/patientPortalInitialState.ts`:

```ts
import type {
  PatientConsultationsIndexData,
  PatientDashboardData,
} from '@/src/features/patient/lib/patientPortal';

export type InitialPatientMeData = {
  authenticated: true;
  profile_complete: boolean;
  consultation_profile_complete?: boolean;
  user?: {
    id: string;
    email: string | null;
    full_name: string | null;
  };
  profile?: {
    consent_to_ai: boolean;
    consent_to_data_processing: boolean;
    photo_path: string | null;
    photo_url: string | null;
  } | null;
  consultation_profile?: {
    date_of_birth: string | null;
    gender: string | null;
    gender_self_describe: string | null;
    phone_number: string | null;
  } | null;
};

export function hasInitialPatientDashboardData(
  input: PatientDashboardData | null | undefined
): input is PatientDashboardData {
  return Boolean(input?.profile_complete && input.user?.id && input.counts);
}

export function hasInitialPatientConsultationsData(
  input: PatientConsultationsIndexData | null | undefined
): input is PatientConsultationsIndexData {
  return Boolean(
    input &&
      Array.isArray(input.upcoming_appointments.items) &&
      Array.isArray(input.past_appointments.items) &&
      typeof input.total_appointments === 'number'
  );
}

export function hasInitialPatientMeData(
  input: InitialPatientMeData | null | undefined
): input is InitialPatientMeData {
  return input?.authenticated === true;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/patient/lib/patientPortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/patient/lib/patientPortalInitialState.ts src/features/patient/lib/patientPortalInitialState.test.ts
git commit -m "test: cover patient portal initial state guards"
```

### Task 3: Server-Render `/patient`

**Files:**
- Modify: `app/patient/page.tsx`
- Modify: `src/features/patient/components/PatientPortalPage.tsx`
- Modify: `src/features/patient/hooks/usePatientDashboardData.ts`

- [ ] **Step 1: Convert the dashboard route to an async server page**

Update `app/patient/page.tsx`:

```tsx
import PatientPortalPage from '@/src/features/patient/components/PatientPortalPage';
import { getPatientDashboardData } from '@/src/features/patient/lib/patientPortal';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export default async function PatientRoute() {
  const { user, fullName } = await requirePatientPageSession('/patient');
  const dashboard = await getPatientDashboardData({
    userId: user.id,
    email: user.email ?? null,
    fullName,
    profileComplete: true,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <PatientPortalPage initialDashboard={dashboard} />
    </>
  );
}
```

- [ ] **Step 2: Add initial-dashboard support to the dashboard hook**

Update `src/features/patient/hooks/usePatientDashboardData.ts`:

```ts
import { hasInitialPatientDashboardData } from '@/src/features/patient/lib/patientPortalInitialState';
```

Change the hook signature and initial state:

```ts
export function usePatientDashboardData(
  nextPath = '/patient',
  initialDashboard?: PatientDashboardData | null
) {
  const router = useRouter();
  const hasInitialDashboard = hasInitialPatientDashboardData(initialDashboard);
  const [loading, setLoading] = useState(!hasInitialDashboard);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<PatientDashboardData | null>(
    hasInitialDashboard ? initialDashboard : null
  );
```

Add this guard at the top of the `useEffect` callback:

```ts
    if (hasInitialPatientDashboardData(initialDashboard)) {
      setDashboard(initialDashboard);
      setLoading(false);
      setError(null);
      return;
    }
```

Keep the existing client fetch, missing-session redirect, and incomplete-profile redirect logic after that guard.

- [ ] **Step 3: Pass the initial dashboard into `PatientPortalPage`**

Update `src/features/patient/components/PatientPortalPage.tsx`:

```tsx
import type {
  PatientDashboardAssessment,
  PatientDashboardAppointment,
  PatientDashboardChat,
  PatientDashboardData,
} from '@/src/features/patient/lib/patientPortal';
```

Change the component signature:

```tsx
type PatientPortalPageProps = {
  initialDashboard?: PatientDashboardData | null;
};

export default function PatientPortalPage({
  initialDashboard = null,
}: PatientPortalPageProps) {
  const router = useRouter();
  const { loading, error, dashboard } = usePatientDashboardData(
    '/patient',
    initialDashboard
  );
```

Keep the existing consultation tabs, paginated collection hooks, and rendering logic unchanged.

- [ ] **Step 4: Verify dashboard flow**

Run: `npm test -- src/features/patient/lib/patientServerSession.test.ts src/features/patient/lib/patientPortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/patient/page.tsx src/features/patient/components/PatientPortalPage.tsx src/features/patient/hooks/usePatientDashboardData.ts
git commit -m "feat: server render patient dashboard"
```

### Task 4: Server-Render `/patient/consultations`

**Files:**
- Modify: `app/patient/consultations/page.tsx`
- Modify: `src/features/patient/components/PatientConsultationsIndexPage.tsx`
- Modify: `src/features/patient/hooks/usePatientConsultationsIndexData.ts`

- [ ] **Step 1: Convert the consultations route to an async server page**

Update `app/patient/consultations/page.tsx`:

```tsx
import PatientConsultationsIndexPage from '@/src/features/patient/components/PatientConsultationsIndexPage';
import { getPatientConsultationsIndexData } from '@/src/features/patient/lib/patientPortal';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';

export default async function PatientConsultationsRoute() {
  const { user } = await requirePatientPageSession('/patient/consultations');
  const consultations = await getPatientConsultationsIndexData({
    userId: user.id,
    limit: 12,
  });

  return <PatientConsultationsIndexPage initialConsultations={consultations} />;
}
```

- [ ] **Step 2: Add initial-consultations support to the consultations hook**

Update `src/features/patient/hooks/usePatientConsultationsIndexData.ts`:

```ts
import { hasInitialPatientConsultationsData } from '@/src/features/patient/lib/patientPortalInitialState';
```

Change the hook signature and initial state:

```ts
export function usePatientConsultationsIndexData(
  nextPath = '/patient/consultations',
  limit = 12,
  initialConsultations?: PatientConsultationsIndexData | null
) {
  const router = useRouter();
  const cachedInitialConsultations = readCachedConsultationsIndex();
  const usableInitialConsultations = hasInitialPatientConsultationsData(initialConsultations)
    ? initialConsultations
    : cachedInitialConsultations;
  const [loading, setLoading] = useState(!usableInitialConsultations);
  const [error, setError] = useState<string | null>(null);
  const [consultations, setConsultations] =
    useState<PatientConsultationsIndexData | null>(usableInitialConsultations);
```

Add this guard at the top of the `useEffect` callback:

```ts
    if (hasInitialPatientConsultationsData(initialConsultations)) {
      cacheConsultationsIndex(initialConsultations);
      setConsultations(initialConsultations);
      setLoading(false);
      setError(null);
      return;
    }
```

Keep the existing session-storage cache and API fetch path for client navigations without server data.

- [ ] **Step 3: Pass initial consultations into the page component**

Update `src/features/patient/components/PatientConsultationsIndexPage.tsx`:

```tsx
import type {
  PatientConsultationsIndexData,
  PatientDashboardAppointment,
} from '@/src/features/patient/lib/patientPortal';
```

Change the component signature:

```tsx
type PatientConsultationsIndexPageProps = {
  initialConsultations?: PatientConsultationsIndexData | null;
};

export default function PatientConsultationsIndexPage({
  initialConsultations = null,
}: PatientConsultationsIndexPageProps) {
  const router = useRouter();
  const [consultationView, setConsultationView] =
    useState<ConsultationView>('next');
  const {
    loading: consultationsLoading,
    error: consultationsError,
    consultations,
  } = usePatientConsultationsIndexData(
    '/patient/consultations',
    12,
    initialConsultations
  );
```

Keep `skipInitialFetchWhenSeeded: true` on both `usePatientPaginatedCollection` calls.

- [ ] **Step 4: Verify consultations flow**

Run: `npm test -- src/features/patient/lib/patientServerSession.test.ts src/features/patient/lib/patientPortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/patient/consultations/page.tsx src/features/patient/components/PatientConsultationsIndexPage.tsx src/features/patient/hooks/usePatientConsultationsIndexData.ts
git commit -m "feat: server render patient consultations"
```

### Task 5: Server-Gate `/patient/doctors` And `/patient/profile`

**Files:**
- Modify: `app/patient/doctors/page.tsx`
- Modify: `app/patient/profile/page.tsx`
- Modify: `src/features/patient/components/PatientProfilePage.tsx`

- [ ] **Step 1: Convert the doctors listing route to server auth gating**

Update `app/patient/doctors/page.tsx`:

```tsx
import DoctorListingPage from '@/src/features/patient/components/DoctorListingPage';
import { requirePatientConsultationProfile } from '@/src/features/patient/lib/patientServerSession';

export const dynamic = 'force-dynamic';

export default async function PatientDoctorsRoute() {
  await requirePatientConsultationProfile('/patient/doctors');

  return <DoctorListingPage />;
}
```

The existing `DoctorListingPage` is already an async server component that calls `listDoctors()`, so this task only replaces the client route gate with a server redirect decision.

- [ ] **Step 2: Build an initial patient profile payload in the profile route**

Update the imports in `app/patient/profile/page.tsx`:

```tsx
import { Suspense } from 'react';

import PatientProfilePage from '@/src/features/patient/components/PatientProfilePage';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';
import { createPatientProfilePhotoSignedUrl } from '@/src/features/patient/lib/patientPhotos';
import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
```

Update `PatientProfileRouteContent`:

```tsx
async function PatientProfileRouteContent({ searchParams }: PatientProfileRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const currentPath = resolvedSearchParams?.next
    ? `/patient/profile?next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '/patient/profile';
  const { user, profile, fullName, consultationProfileComplete } =
    await requirePatientPageSession(currentPath);
  const photoUrl = await createPatientProfilePhotoSignedUrl(profile.photo_path);

  return (
    <PatientProfilePage
      nextPath={resolvedSearchParams?.next}
      initialPatientMe={{
        authenticated: true,
        user: {
          id: user.id,
          email: user.email ?? null,
          full_name: fullName,
        },
        profile_complete: true,
        consultation_profile_complete: consultationProfileComplete,
        profile: {
          consent_to_ai: profile.consent_to_ai,
          consent_to_data_processing: profile.consent_to_data_processing,
          photo_path: profile.photo_path,
          photo_url: photoUrl,
        },
        consultation_profile: {
          date_of_birth: profile.date_of_birth,
          gender: profile.gender,
          gender_self_describe: profile.gender_self_describe,
          phone_number: profile.phone_number,
        },
      }}
    />
  );
}
```

- [ ] **Step 3: Add initial patient-me support to `PatientProfilePage`**

Update `src/features/patient/components/PatientProfilePage.tsx`:

```tsx
import type { InitialPatientMeData } from '@/src/features/patient/lib/patientPortalInitialState';
import { hasInitialPatientMeData } from '@/src/features/patient/lib/patientPortalInitialState';
```

Change the props type:

```tsx
type PatientProfilePageProps = {
  nextPath?: string;
  initialPatientMe?: InitialPatientMeData | null;
};
```

Change the component signature and initial loading state:

```tsx
export default function PatientProfilePage({
  nextPath,
  initialPatientMe = null,
}: PatientProfilePageProps) {
  const hasInitialMe = hasInitialPatientMeData(initialPatientMe);
  const [loading, setLoading] = useState(!hasInitialMe);
```

Initialize form state from `initialPatientMe` using the same fields currently populated by the `/api/patient/me` fetch:

```tsx
  const [fullName, setFullName] = useState(initialPatientMe?.user?.full_name ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(
    initialPatientMe?.consultation_profile?.date_of_birth ?? ''
  );
  const [gender, setGender] = useState(
    initialPatientMe?.consultation_profile?.gender ?? ''
  );
  const [genderSelfDescribe, setGenderSelfDescribe] = useState(
    initialPatientMe?.consultation_profile?.gender_self_describe ?? ''
  );
  const [phoneNumber, setPhoneNumber] = useState(
    initialPatientMe?.consultation_profile?.phone_number ?? ''
  );
  const [photoPath, setPhotoPath] = useState(initialPatientMe?.profile?.photo_path ?? null);
  const [photoUrl, setPhotoUrl] = useState(initialPatientMe?.profile?.photo_url ?? null);
```

Add this guard at the top of the existing effect that loads `/api/patient/me`:

```tsx
    if (hasInitialPatientMeData(initialPatientMe)) {
      setLoading(false);
      setError(null);
      return;
    }
```

Keep the existing submit, photo upload, and post-save redirect behavior unchanged.

- [ ] **Step 4: Verify doctors and profile flow**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/patient/doctors/page.tsx app/patient/profile/page.tsx src/features/patient/components/PatientProfilePage.tsx
git commit -m "feat: server gate patient doctors and profile"
```

### Task 6: Final Regression And Browser Verification

**Files:**
- No code changes expected.

- [ ] **Step 1: Run focused automated verification**

Run: `npm test -- src/shared/lib/supabaseCookieStorage.test.ts src/shared/lib/serverSupabaseSession.test.ts src/features/patient/lib/patientServerSession.test.ts src/features/patient/lib/patientPortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 2: Run full type verification**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 3: Start the app and verify the scoped patient routes manually**

Run: `npm run dev`

Open:
- `http://localhost:3000/patient`
- `http://localhost:3000/patient/consultations`
- `http://localhost:3000/patient/doctors`
- `http://localhost:3000/patient/profile`

Expected:
- Signed-in, onboarded patients land directly on populated pages without the old route-gate loading screen.
- Signed-out sessions redirect to `/auth?next=...` before client bootstrapping.
- Patients who have not completed patient onboarding redirect to `/patient/onboarding?next=...`.
- Patients missing consultation-profile fields redirect from `/patient/doctors` to `/patient/profile?next=%2Fpatient%2Fdoctors`.
- Existing patient dashboard interactions, consultations pagination, doctor listing links, and profile save/photo flows still work after hydration.

- [ ] **Step 4: Commit**

```bash
git add .
git commit -m "test: verify patient cookie auth server rendering"
```
