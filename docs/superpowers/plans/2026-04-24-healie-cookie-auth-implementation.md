# Healie Cookie Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the healie portal's first-load auth and key page data for `/healie`, `/healie/consultations`, `/healie/healers`, and `/healie/profile` from client-only session bootstrapping to cookie-readable server rendering.

**Architecture:** Reuse the shared cookie-backed Supabase browser storage and server cookie parsing helpers created by the healer cookie-auth work. Add healie-specific server helpers that read the mirrored session cookie, verify the authenticated Supabase user, enforce healie access controls, check healie onboarding/profile completion, and return server redirect decisions. Convert the healie page entries into server-gated shells and hydrate existing client components with additive initial props where those components currently fetch after mount.

**Tech Stack:** Next.js App Router, React client/server components, TypeScript, Supabase JS, Node test runner, existing healie portal data loaders in `src/features/healie/lib/healiePortal.ts`, existing healie auth helpers in `src/features/healie/lib/healieAuth.ts`.

---

## File Map

- `src/shared/lib/supabaseCookieStorage.ts`
  - Reuse existing cookie-backed browser storage from the healer implementation. Do not create a second cookie name or healie-only storage adapter.
- `src/shared/lib/serverSupabaseSession.ts`
  - Reuse existing server cookie parsing helper for extracting the Supabase access token.
- `src/features/healie/lib/healieServerSession.ts`
  - New healie-specific server helper layer for authenticated user resolution, admin-control enforcement, onboarding checks, consultation-profile checks, and redirect decisions.
- `src/features/healie/lib/healieServerSession.test.ts`
  - Tests for signed-out, incomplete-onboarding, suspended-account, complete-healie, and consultation-profile redirect outcomes.
- `src/features/healie/lib/healiePortalInitialState.ts`
  - New pure helper module for "has usable initial data" checks so the initial-prop guards are testable without a React test harness.
- `src/features/healie/lib/healiePortalInitialState.test.ts`
  - Tests covering dashboard and consultations initial-data guards.
- `src/features/healie/hooks/useHealieDashboardData.ts`
  - Accept optional initial dashboard data and skip the first client fetch when it is present.
- `src/features/healie/hooks/useHealieConsultationsIndexData.ts`
  - Accept optional initial consultations index data and skip the first client fetch when it is present.
- `src/features/healie/components/HealiePortalPage.tsx`
  - Accept `initialDashboard`; pass it into `useHealieDashboardData`.
- `src/features/healie/components/HealieConsultationsIndexPage.tsx`
  - Accept `initialConsultations`; pass it into `useHealieConsultationsIndexData`.
- `src/features/healie/components/HealieProfilePage.tsx`
  - Accept `initialHealieMe`; use it as initial state for the `/api/healie/me` payload, while keeping existing save/update behavior client-side.
- `app/healie/page.tsx`
  - Convert to async server page that resolves healie auth, loads dashboard data, and renders `HealiePortalPage` with initial props.
- `app/healie/consultations/page.tsx`
  - Convert to async server page that resolves healie auth and loads `HealieConsultationsIndexData`.
- `app/healie/healers/page.tsx`
  - Convert to async server page that resolves healie auth before rendering the existing server-rendered healer listing.
- `app/healie/profile/page.tsx`
  - Convert the inner content to use healie server auth and pass initial profile/session data to `HealieProfilePage`.

### Task 1: Add Healie Server Auth Resolution And Redirect Decisions

**Files:**
- Create: `src/features/healie/lib/healieServerSession.ts`
- Test: `src/features/healie/lib/healieServerSession.test.ts`

- [ ] **Step 1: Write the failing healie server session tests**

Create `src/features/healie/lib/healieServerSession.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getHealieConsultationProfileRedirectTarget,
  getHealiePortalRedirectTarget,
  hasCompletedHealieProfile,
} from '@/src/features/healie/lib/healieServerSession';

test('hasCompletedHealieProfile returns false for null profiles', () => {
  assert.equal(hasCompletedHealieProfile(null), false);
});

test('healie routes redirect signed-out users to healie auth', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie',
      authenticated: false,
      profileComplete: false,
      accessSuspended: false,
    }),
    '/auth?next=%2Fhealie'
  );
});

test('healie routes redirect incomplete healies to onboarding', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie/consultations',
      authenticated: true,
      profileComplete: false,
      accessSuspended: false,
    }),
    '/healie/onboarding?next=%2Fhealie%2Fconsultations'
  );
});

test('healie routes redirect suspended healies to auth', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie',
      authenticated: true,
      profileComplete: true,
      accessSuspended: true,
    }),
    '/auth?next=%2Fhealie'
  );
});

test('healie routes allow complete active healies through', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie/healers',
      authenticated: true,
      profileComplete: true,
      accessSuspended: false,
    }),
    null
  );
});

test('consultation profile routes redirect incomplete consultation profiles to profile page', () => {
  assert.equal(
    getHealieConsultationProfileRedirectTarget({
      nextPath: '/healie/healers',
      consultationProfileComplete: false,
    }),
    '/healie/profile?next=%2Fhealie%2Fhealers'
  );
});

test('consultation profile routes allow complete consultation profiles through', () => {
  assert.equal(
    getHealieConsultationProfileRedirectTarget({
      nextPath: '/healie/healers',
      consultationProfileComplete: true,
    }),
    null
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/healie/lib/healieServerSession.test.ts`

Expected: FAIL because `src/features/healie/lib/healieServerSession.ts` does not exist yet.

- [ ] **Step 3: Implement healie server auth helpers**

Create `src/features/healie/lib/healieServerSession.ts`:

```ts
import 'server-only';

import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';

import { supabaseServer } from '@/lib/supabase-server';
import { getEffectiveHealieAdminControls } from '@/src/features/healie/lib/healieAdminControls';
import {
  getHealieConsultationProfileStatus,
  getHealieFullNameFromUser,
  getHealieProfileByUserId,
  type HealieProfileRecord,
} from '@/src/features/healie/lib/healieAuth';
import { getAccessTokenFromRequestCookies } from '@/src/shared/lib/serverSupabaseSession';

type HealieServerSession = {
  user: User;
  profile: HealieProfileRecord;
  fullName: string | null;
  consultationProfileComplete: boolean;
};

function buildHealieAuthHref(nextPath: string): string {
  return `/auth?next=${encodeURIComponent(nextPath)}`;
}

function buildHealieOnboardingHref(nextPath: string): string {
  return `/healie/onboarding?next=${encodeURIComponent(nextPath)}`;
}

export function hasCompletedHealieProfile(
  profile: HealieProfileRecord | null
): boolean {
  return Boolean(profile);
}

export function getHealiePortalRedirectTarget(input: {
  nextPath: string;
  authenticated: boolean;
  profileComplete: boolean;
  accessSuspended: boolean;
}): string | null {
  if (!input.authenticated || input.accessSuspended) {
    return buildHealieAuthHref(input.nextPath);
  }

  if (!input.profileComplete) {
    return buildHealieOnboardingHref(input.nextPath);
  }

  return null;
}

export function getHealieConsultationProfileRedirectTarget(input: {
  nextPath: string;
  consultationProfileComplete: boolean;
}): string | null {
  if (input.consultationProfileComplete) {
    return null;
  }

  return `/healie/profile?next=${encodeURIComponent(input.nextPath)}`;
}

export async function requireHealiePageSession(
  nextPath: string
): Promise<HealieServerSession> {
  const accessToken = await getAccessTokenFromRequestCookies();

  if (!accessToken) {
    redirect(buildHealieAuthHref(nextPath));
  }

  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    redirect(buildHealieAuthHref(nextPath));
  }

  const user = data.user;
  const [profile, adminControls] = await Promise.all([
    getHealieProfileByUserId(user.id),
    getEffectiveHealieAdminControls(user.id),
  ]);

  const redirectTarget = getHealiePortalRedirectTarget({
    nextPath,
    authenticated: true,
    profileComplete: hasCompletedHealieProfile(profile),
    accessSuspended: adminControls.access_status === 'suspended',
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  const fullName = getHealieFullNameFromUser(user);
  const consultationStatus = getHealieConsultationProfileStatus({
    fullName,
    profile,
  });

  return {
    user,
    profile: profile as HealieProfileRecord,
    fullName,
    consultationProfileComplete: consultationStatus.complete,
  };
}

export async function requireHealieConsultationProfile(
  nextPath: string
): Promise<HealieServerSession> {
  const session = await requireHealiePageSession(nextPath);
  const redirectTarget = getHealieConsultationProfileRedirectTarget({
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

Run: `npm test -- src/features/healie/lib/healieServerSession.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/healie/lib/healieServerSession.ts src/features/healie/lib/healieServerSession.test.ts
git commit -m "feat: add healie server session resolution"
```

### Task 2: Add Testable Initial-State Guards For Healie Pages

**Files:**
- Create: `src/features/healie/lib/healiePortalInitialState.ts`
- Test: `src/features/healie/lib/healiePortalInitialState.test.ts`

- [ ] **Step 1: Write the failing initial-state guard tests**

Create `src/features/healie/lib/healiePortalInitialState.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  hasInitialHealieConsultationsData,
  hasInitialHealieDashboardData,
  hasInitialHealieMeData,
} from '@/src/features/healie/lib/healiePortalInitialState';

test('dashboard guard requires a complete healie dashboard payload', () => {
  assert.equal(hasInitialHealieDashboardData(null), false);
  assert.equal(
    hasInitialHealieDashboardData({
      user: { id: 'healie-1', email: 'p@example.com', full_name: 'Healie One' },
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
  assert.equal(hasInitialHealieConsultationsData(null), false);
  assert.equal(
    hasInitialHealieConsultationsData({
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

test('healie me guard requires authenticated true', () => {
  assert.equal(hasInitialHealieMeData(null), false);
  assert.equal(
    hasInitialHealieMeData({
      authenticated: true,
      profile_complete: true,
      consultation_profile_complete: true,
    }),
    true
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/healie/lib/healiePortalInitialState.test.ts`

Expected: FAIL because `src/features/healie/lib/healiePortalInitialState.ts` does not exist yet.

- [ ] **Step 3: Implement pure initial-state guard helpers**

Create `src/features/healie/lib/healiePortalInitialState.ts`:

```ts
import type {
  HealieConsultationsIndexData,
  HealieDashboardData,
} from '@/src/features/healie/lib/healiePortal';

export type InitialHealieMeData = {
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

export function hasInitialHealieDashboardData(
  input: HealieDashboardData | null | undefined
): input is HealieDashboardData {
  return Boolean(input?.profile_complete && input.user?.id && input.counts);
}

export function hasInitialHealieConsultationsData(
  input: HealieConsultationsIndexData | null | undefined
): input is HealieConsultationsIndexData {
  return Boolean(
    input &&
      Array.isArray(input.upcoming_appointments.items) &&
      Array.isArray(input.past_appointments.items) &&
      typeof input.total_appointments === 'number'
  );
}

export function hasInitialHealieMeData(
  input: InitialHealieMeData | null | undefined
): input is InitialHealieMeData {
  return input?.authenticated === true;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/healie/lib/healiePortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/healie/lib/healiePortalInitialState.ts src/features/healie/lib/healiePortalInitialState.test.ts
git commit -m "test: cover healie portal initial state guards"
```

### Task 3: Server-Render `/healie`

**Files:**
- Modify: `app/healie/page.tsx`
- Modify: `src/features/healie/components/HealiePortalPage.tsx`
- Modify: `src/features/healie/hooks/useHealieDashboardData.ts`

- [ ] **Step 1: Convert the dashboard route to an async server page**

Update `app/healie/page.tsx`:

```tsx
import HealiePortalPage from '@/src/features/healie/components/HealiePortalPage';
import { getHealieDashboardData } from '@/src/features/healie/lib/healiePortal';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export default async function HealieRoute() {
  const { user, fullName } = await requireHealiePageSession('/healie');
  const dashboard = await getHealieDashboardData({
    userId: user.id,
    email: user.email ?? null,
    fullName,
    profileComplete: true,
  });

  return (
    <>
      <ScrollToTopOnMount />
      <HealiePortalPage initialDashboard={dashboard} />
    </>
  );
}
```

- [ ] **Step 2: Add initial-dashboard support to the dashboard hook**

Update `src/features/healie/hooks/useHealieDashboardData.ts`:

```ts
import { hasInitialHealieDashboardData } from '@/src/features/healie/lib/healiePortalInitialState';
```

Change the hook signature and initial state:

```ts
export function useHealieDashboardData(
  nextPath = '/healie',
  initialDashboard?: HealieDashboardData | null
) {
  const router = useRouter();
  const hasInitialDashboard = hasInitialHealieDashboardData(initialDashboard);
  const [loading, setLoading] = useState(!hasInitialDashboard);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<HealieDashboardData | null>(
    hasInitialDashboard ? initialDashboard : null
  );
```

Add this guard at the top of the `useEffect` callback:

```ts
    if (hasInitialHealieDashboardData(initialDashboard)) {
      setDashboard(initialDashboard);
      setLoading(false);
      setError(null);
      return;
    }
```

Keep the existing client fetch, missing-session redirect, and incomplete-profile redirect logic after that guard.

- [ ] **Step 3: Pass the initial dashboard into `HealiePortalPage`**

Update `src/features/healie/components/HealiePortalPage.tsx`:

```tsx
import type {
  HealieDashboardAssessment,
  HealieDashboardAppointment,
  HealieDashboardChat,
  HealieDashboardData,
} from '@/src/features/healie/lib/healiePortal';
```

Change the component signature:

```tsx
type HealiePortalPageProps = {
  initialDashboard?: HealieDashboardData | null;
};

export default function HealiePortalPage({
  initialDashboard = null,
}: HealiePortalPageProps) {
  const router = useRouter();
  const { loading, error, dashboard } = useHealieDashboardData(
    '/healie',
    initialDashboard
  );
```

Keep the existing consultation tabs, paginated collection hooks, and rendering logic unchanged.

- [ ] **Step 4: Verify dashboard flow**

Run: `npm test -- src/features/healie/lib/healieServerSession.test.ts src/features/healie/lib/healiePortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/healie/page.tsx src/features/healie/components/HealiePortalPage.tsx src/features/healie/hooks/useHealieDashboardData.ts
git commit -m "feat: server render healie dashboard"
```

### Task 4: Server-Render `/healie/consultations`

**Files:**
- Modify: `app/healie/consultations/page.tsx`
- Modify: `src/features/healie/components/HealieConsultationsIndexPage.tsx`
- Modify: `src/features/healie/hooks/useHealieConsultationsIndexData.ts`

- [ ] **Step 1: Convert the consultations route to an async server page**

Update `app/healie/consultations/page.tsx`:

```tsx
import HealieConsultationsIndexPage from '@/src/features/healie/components/HealieConsultationsIndexPage';
import { getHealieConsultationsIndexData } from '@/src/features/healie/lib/healiePortal';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function HealieConsultationsRoute() {
  const { user } = await requireHealiePageSession('/healie/consultations');
  const consultations = await getHealieConsultationsIndexData({
    userId: user.id,
    limit: 12,
  });

  return <HealieConsultationsIndexPage initialConsultations={consultations} />;
}
```

- [ ] **Step 2: Add initial-consultations support to the consultations hook**

Update `src/features/healie/hooks/useHealieConsultationsIndexData.ts`:

```ts
import { hasInitialHealieConsultationsData } from '@/src/features/healie/lib/healiePortalInitialState';
```

Change the hook signature and initial state:

```ts
export function useHealieConsultationsIndexData(
  nextPath = '/healie/consultations',
  limit = 12,
  initialConsultations?: HealieConsultationsIndexData | null
) {
  const router = useRouter();
  const cachedInitialConsultations = readCachedConsultationsIndex();
  const usableInitialConsultations = hasInitialHealieConsultationsData(initialConsultations)
    ? initialConsultations
    : cachedInitialConsultations;
  const [loading, setLoading] = useState(!usableInitialConsultations);
  const [error, setError] = useState<string | null>(null);
  const [consultations, setConsultations] =
    useState<HealieConsultationsIndexData | null>(usableInitialConsultations);
```

Add this guard at the top of the `useEffect` callback:

```ts
    if (hasInitialHealieConsultationsData(initialConsultations)) {
      cacheConsultationsIndex(initialConsultations);
      setConsultations(initialConsultations);
      setLoading(false);
      setError(null);
      return;
    }
```

Keep the existing session-storage cache and API fetch path for client navigations without server data.

- [ ] **Step 3: Pass initial consultations into the page component**

Update `src/features/healie/components/HealieConsultationsIndexPage.tsx`:

```tsx
import type {
  HealieConsultationsIndexData,
  HealieDashboardAppointment,
} from '@/src/features/healie/lib/healiePortal';
```

Change the component signature:

```tsx
type HealieConsultationsIndexPageProps = {
  initialConsultations?: HealieConsultationsIndexData | null;
};

export default function HealieConsultationsIndexPage({
  initialConsultations = null,
}: HealieConsultationsIndexPageProps) {
  const router = useRouter();
  const [consultationView, setConsultationView] =
    useState<ConsultationView>('next');
  const {
    loading: consultationsLoading,
    error: consultationsError,
    consultations,
  } = useHealieConsultationsIndexData(
    '/healie/consultations',
    12,
    initialConsultations
  );
```

Keep `skipInitialFetchWhenSeeded: true` on both `useHealiePaginatedCollection` calls.

- [ ] **Step 4: Verify consultations flow**

Run: `npm test -- src/features/healie/lib/healieServerSession.test.ts src/features/healie/lib/healiePortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/healie/consultations/page.tsx src/features/healie/components/HealieConsultationsIndexPage.tsx src/features/healie/hooks/useHealieConsultationsIndexData.ts
git commit -m "feat: server render healie consultations"
```

### Task 5: Server-Gate `/healie/healers` And `/healie/profile`

**Files:**
- Modify: `app/healie/healers/page.tsx`
- Modify: `app/healie/profile/page.tsx`
- Modify: `src/features/healie/components/HealieProfilePage.tsx`

- [ ] **Step 1: Convert the healers listing route to server auth gating**

Update `app/healie/healers/page.tsx`:

```tsx
import HealerListingPage from '@/src/features/healie/components/HealerListingPage';
import { requireHealieConsultationProfile } from '@/src/features/healie/lib/healieServerSession';

export const dynamic = 'force-dynamic';

export default async function HealieHealersRoute() {
  await requireHealieConsultationProfile('/healie/healers');

  return <HealerListingPage />;
}
```

The existing `HealerListingPage` is already an async server component that calls `listHealers()`, so this task only replaces the client route gate with a server redirect decision.

- [ ] **Step 2: Build an initial healie profile payload in the profile route**

Update the imports in `app/healie/profile/page.tsx`:

```tsx
import { Suspense } from 'react';

import HealieProfilePage from '@/src/features/healie/components/HealieProfilePage';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';
import { createHealieProfilePhotoSignedUrl } from '@/src/features/healie/lib/healiePhotos';
import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
```

Update `HealieProfileRouteContent`:

```tsx
async function HealieProfileRouteContent({ searchParams }: HealieProfileRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const currentPath = resolvedSearchParams?.next
    ? `/healie/profile?next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '/healie/profile';
  const { user, profile, fullName, consultationProfileComplete } =
    await requireHealiePageSession(currentPath);
  const photoUrl = await createHealieProfilePhotoSignedUrl(profile.photo_path);

  return (
    <HealieProfilePage
      nextPath={resolvedSearchParams?.next}
      initialHealieMe={{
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

- [ ] **Step 3: Add initial healie-me support to `HealieProfilePage`**

Update `src/features/healie/components/HealieProfilePage.tsx`:

```tsx
import type { InitialHealieMeData } from '@/src/features/healie/lib/healiePortalInitialState';
import { hasInitialHealieMeData } from '@/src/features/healie/lib/healiePortalInitialState';
```

Change the props type:

```tsx
type HealieProfilePageProps = {
  nextPath?: string;
  initialHealieMe?: InitialHealieMeData | null;
};
```

Change the component signature and initial loading state:

```tsx
export default function HealieProfilePage({
  nextPath,
  initialHealieMe = null,
}: HealieProfilePageProps) {
  const hasInitialMe = hasInitialHealieMeData(initialHealieMe);
  const [loading, setLoading] = useState(!hasInitialMe);
```

Initialize form state from `initialHealieMe` using the same fields currently populated by the `/api/healie/me` fetch:

```tsx
  const [fullName, setFullName] = useState(initialHealieMe?.user?.full_name ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(
    initialHealieMe?.consultation_profile?.date_of_birth ?? ''
  );
  const [gender, setGender] = useState(
    initialHealieMe?.consultation_profile?.gender ?? ''
  );
  const [genderSelfDescribe, setGenderSelfDescribe] = useState(
    initialHealieMe?.consultation_profile?.gender_self_describe ?? ''
  );
  const [phoneNumber, setPhoneNumber] = useState(
    initialHealieMe?.consultation_profile?.phone_number ?? ''
  );
  const [photoPath, setPhotoPath] = useState(initialHealieMe?.profile?.photo_path ?? null);
  const [photoUrl, setPhotoUrl] = useState(initialHealieMe?.profile?.photo_url ?? null);
```

Add this guard at the top of the existing effect that loads `/api/healie/me`:

```tsx
    if (hasInitialHealieMeData(initialHealieMe)) {
      setLoading(false);
      setError(null);
      return;
    }
```

Keep the existing submit, photo upload, and post-save redirect behavior unchanged.

- [ ] **Step 4: Verify healers and profile flow**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/healie/healers/page.tsx app/healie/profile/page.tsx src/features/healie/components/HealieProfilePage.tsx
git commit -m "feat: server gate healie healers and profile"
```

### Task 6: Final Regression And Browser Verification

**Files:**
- No code changes expected.

- [ ] **Step 1: Run focused automated verification**

Run: `npm test -- src/shared/lib/supabaseCookieStorage.test.ts src/shared/lib/serverSupabaseSession.test.ts src/features/healie/lib/healieServerSession.test.ts src/features/healie/lib/healiePortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 2: Run full type verification**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 3: Start the app and verify the scoped healie routes manually**

Run: `npm run dev`

Open:
- `http://localhost:3000/healie`
- `http://localhost:3000/healie/consultations`
- `http://localhost:3000/healie/healers`
- `http://localhost:3000/healie/profile`

Expected:
- Signed-in, onboarded healies land directly on populated pages without the old route-gate loading screen.
- Signed-out sessions redirect to `/auth?next=...` before client bootstrapping.
- Healies who have not completed healie onboarding redirect to `/healie/onboarding?next=...`.
- Healies missing consultation-profile fields redirect from `/healie/healers` to `/healie/profile?next=%2Fhealie%2Fhealers`.
- Existing healie dashboard interactions, consultations pagination, healer listing links, and profile save/photo flows still work after hydration.

- [ ] **Step 4: Commit**

```bash
git add .
git commit -m "test: verify healie cookie auth server rendering"
```
