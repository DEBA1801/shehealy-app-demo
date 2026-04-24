# Doctor Cookie Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the doctor portal's first-load auth and data fetch for `/doctor`, `/doctor/appointments`, `/doctor/patients`, and `/doctor/availability` from client-only session bootstrapping to cookie-readable server rendering.

**Architecture:** Keep Supabase browser sign-in in place, but replace the current sessionStorage-only persistence with a browser storage layer that mirrors the serialized session into a cookie. Add server helpers that read that cookie, resolve the authenticated doctor, and return redirect decisions for doctor pages. Convert the four high-traffic doctor page entries into server-rendered shells that load initial data on the server and hydrate the existing client components through additive `initial*` props.

**Tech Stack:** Next.js App Router, React client/server components, TypeScript, Supabase JS, Node test runner, existing doctor portal data loaders in `src/features/doctor/lib/doctorPortal.ts`.

---

## File Map

- `lib/supabase.ts`
  - Replace the sessionStorage-only Supabase storage adapter with a browser adapter that writes the session JSON to both browser storage and a cookie.
- `src/shared/lib/supabaseCookieStorage.ts`
  - New shared constants and helpers for serializing, deserializing, setting, and clearing the auth cookie from the browser.
- `src/shared/lib/supabaseCookieStorage.test.ts`
  - Regression coverage for cookie serialization and fallback parsing.
- `src/shared/lib/serverSupabaseSession.ts`
  - New server-only helpers for reading the mirrored Supabase session from Next.js cookies and extracting the access token safely.
- `src/shared/lib/serverSupabaseSession.test.ts`
  - Focused tests for cookie parsing and access-token extraction.
- `src/features/doctor/lib/doctorServerSession.ts`
  - New doctor-specific server helper layer for doctor auth, onboarding checks, and server-side redirect decisions.
- `src/features/doctor/lib/doctorServerSession.test.ts`
  - Tests for signed-out, wrong-role, incomplete-profile, and valid-doctor outcomes.
- `app/doctor/page.tsx`
  - Convert to async server page that resolves doctor auth, loads initial dashboard data, and renders `DoctorPortalPage` with initial props.
- `app/doctor/appointments/page.tsx`
  - Convert to async server page that resolves doctor auth and loads `DoctorAppointmentsIndexResponse`.
- `app/doctor/patients/page.tsx`
  - Convert to async server page that resolves doctor auth and loads assigned patients.
- `app/doctor/availability/page.tsx`
  - Convert to async server page that resolves doctor auth and loads availability state.
- `src/features/doctor/components/DoctorPortalPage.tsx`
  - Accept `initialDoctor` and `initialDashboard`; skip the first client fetch when those props are present.
- `src/features/doctor/components/DoctorAppointmentsPage.tsx`
  - Accept `initialAppointmentsData`; use it as the initial state and avoid mount refetch when provided.
- `src/features/doctor/components/DoctorPatientsPage.tsx`
  - Accept `initialPatients`; use it as initial state and avoid mount refetch when provided.
- `src/features/doctor/components/DoctorAvailabilityPage.tsx`
  - Accept `initialAvailability`; initialize slots and recurring rule state from it and avoid mount refetch when provided.
- `src/features/doctor/lib/doctorPortalInitialState.ts`
  - New pure helper module for "has usable initial data" checks so the fetch-skipping behavior is testable without a React test harness.
- `src/features/doctor/lib/doctorPortalInitialState.test.ts`
  - Tests that cover the initial-prop guard logic for all four page types.

### Task 1: Add Cookie-Backed Browser Session Storage

**Files:**
- Create: `src/shared/lib/supabaseCookieStorage.ts`
- Test: `src/shared/lib/supabaseCookieStorage.test.ts`
- Modify: `lib/supabase.ts`

- [ ] **Step 1: Write the failing cookie helper tests**

Create `src/shared/lib/supabaseCookieStorage.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SUPABASE_AUTH_COOKIE_NAME,
  deserializeSupabaseSessionCookie,
  serializeSupabaseSessionCookie,
} from '@/src/shared/lib/supabaseCookieStorage';

test('serializeSupabaseSessionCookie stores the full session payload', () => {
  const serialized = serializeSupabaseSessionCookie({
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_at: 123,
  });

  assert.equal(typeof serialized, 'string');
  assert.deepEqual(JSON.parse(serialized), {
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_at: 123,
  });
});

test('deserializeSupabaseSessionCookie returns null for invalid JSON', () => {
  assert.equal(deserializeSupabaseSessionCookie('not-json'), null);
});

test('cookie name stays stable for browser and server helpers', () => {
  assert.equal(SUPABASE_AUTH_COOKIE_NAME, 'shehealy-supabase-auth');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/shared/lib/supabaseCookieStorage.test.ts`

Expected: FAIL because the helper module does not exist yet.

- [ ] **Step 3: Implement cookie helpers and wire Supabase browser storage**

Create `src/shared/lib/supabaseCookieStorage.ts`:

```ts
import type { Session, SupportedStorage } from '@supabase/supabase-js';

export const SUPABASE_AUTH_COOKIE_NAME = 'shehealy-supabase-auth';
const SUPABASE_AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function serializeSupabaseSessionCookie(session: Partial<Session>): string {
  return JSON.stringify(session);
}

export function deserializeSupabaseSessionCookie(
  value: string | null | undefined
): Partial<Session> | null {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as Partial<Session>;
  } catch {
    return null;
  }
}

function writeAuthCookie(value: string): void {
  document.cookie = `${SUPABASE_AUTH_COOKIE_NAME}=${encodeURIComponent(value)}; Path=/; Max-Age=${SUPABASE_AUTH_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

function clearAuthCookie(): void {
  document.cookie = `${SUPABASE_AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export const browserSupabaseStorage: SupportedStorage = {
  get isServer() {
    return typeof window === 'undefined';
  },
  getItem(key) {
    return getLocalStorage()?.getItem(key) ?? null;
  },
  setItem(key, value) {
    getLocalStorage()?.setItem(key, value);
    writeAuthCookie(value);
  },
  removeItem(key) {
    getLocalStorage()?.removeItem(key);
    clearAuthCookie();
  },
};
```

Update `lib/supabase.ts`:

```ts
import { createClient } from '@supabase/supabase-js';

import { browserSupabaseStorage } from '@/src/shared/lib/supabaseCookieStorage';

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    storage: browserSupabaseStorage,
  },
});
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/shared/lib/supabaseCookieStorage.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/supabase.ts src/shared/lib/supabaseCookieStorage.ts src/shared/lib/supabaseCookieStorage.test.ts
git commit -m "feat: mirror supabase sessions into auth cookie"
```

### Task 2: Add Server Session Parsing Helpers

**Files:**
- Create: `src/shared/lib/serverSupabaseSession.ts`
- Test: `src/shared/lib/serverSupabaseSession.test.ts`

- [ ] **Step 1: Write the failing server session tests**

Create `src/shared/lib/serverSupabaseSession.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getAccessTokenFromSerializedSupabaseSession,
  parseSupabaseSessionCookie,
} from '@/src/shared/lib/serverSupabaseSession';

test('parseSupabaseSessionCookie returns null for missing cookie values', () => {
  assert.equal(parseSupabaseSessionCookie(undefined), null);
});

test('getAccessTokenFromSerializedSupabaseSession returns the access token', () => {
  assert.equal(
    getAccessTokenFromSerializedSupabaseSession(
      '{"access_token":"doctor-access","refresh_token":"doctor-refresh"}'
    ),
    'doctor-access'
  );
});

test('getAccessTokenFromSerializedSupabaseSession returns null for invalid payloads', () => {
  assert.equal(getAccessTokenFromSerializedSupabaseSession('{"refresh_token":"only"}'), null);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/shared/lib/serverSupabaseSession.test.ts`

Expected: FAIL because the server helper module does not exist yet.

- [ ] **Step 3: Implement server cookie parsing helpers**

Create `src/shared/lib/serverSupabaseSession.ts`:

```ts
import 'server-only';

import { cookies } from 'next/headers';

import {
  SUPABASE_AUTH_COOKIE_NAME,
  deserializeSupabaseSessionCookie,
} from '@/src/shared/lib/supabaseCookieStorage';

export function parseSupabaseSessionCookie(
  serialized: string | null | undefined
) {
  return deserializeSupabaseSessionCookie(serialized);
}

export function getAccessTokenFromSerializedSupabaseSession(
  serialized: string | null | undefined
): string | null {
  const session = parseSupabaseSessionCookie(serialized);
  const token = session?.access_token;
  return typeof token === 'string' && token.length > 0 ? token : null;
}

export async function getAccessTokenFromRequestCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return getAccessTokenFromSerializedSupabaseSession(
    cookieStore.get(SUPABASE_AUTH_COOKIE_NAME)?.value
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/shared/lib/serverSupabaseSession.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/shared/lib/serverSupabaseSession.ts src/shared/lib/serverSupabaseSession.test.ts
git commit -m "feat: read mirrored supabase session from server cookies"
```

### Task 3: Add Doctor Server Auth Resolution And Redirect Decisions

**Files:**
- Create: `src/features/doctor/lib/doctorServerSession.ts`
- Test: `src/features/doctor/lib/doctorServerSession.test.ts`
- Modify: `src/features/doctor/lib/doctorAuth.ts` only if a shared helper export is needed

- [ ] **Step 1: Write the failing doctor server session tests**

Create `src/features/doctor/lib/doctorServerSession.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getDoctorPortalRedirectTarget,
  hasCompletedDoctorProfile,
} from '@/src/features/doctor/lib/doctorServerSession';

test('hasCompletedDoctorProfile returns false for null profiles', () => {
  assert.equal(hasCompletedDoctorProfile(null), false);
});

test('doctor routes redirect signed-out users to doctor auth', () => {
  assert.equal(
    getDoctorPortalRedirectTarget({
      nextPath: '/doctor',
      userRole: null,
      profileComplete: false,
    }),
    '/auth?type=doctor&next=%2Fdoctor'
  );
});

test('doctor routes redirect incomplete doctors to onboarding', () => {
  assert.equal(
    getDoctorPortalRedirectTarget({
      nextPath: '/doctor/patients',
      userRole: 'doctor',
      profileComplete: false,
    }),
    '/doctor/onboarding'
  );
});

test('doctor routes allow complete doctors through', () => {
  assert.equal(
    getDoctorPortalRedirectTarget({
      nextPath: '/doctor/availability',
      userRole: 'doctor',
      profileComplete: true,
    }),
    null
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/doctor/lib/doctorServerSession.test.ts`

Expected: FAIL because the server auth helper module does not exist yet.

- [ ] **Step 3: Implement doctor server auth helpers**

Create `src/features/doctor/lib/doctorServerSession.ts`:

```ts
import 'server-only';

import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';

import { supabaseServer } from '@/lib/supabase-server';
import { getDoctorProfileByUserId, type DoctorProfileRecord } from '@/src/features/doctor/lib/doctorAuth';
import { getAccessTokenFromRequestCookies } from '@/src/shared/lib/serverSupabaseSession';
import { buildAuthHref, resolveAuthenticatedDestination } from '@/src/shared/lib/authRouting';

export function hasCompletedDoctorProfile(profile: DoctorProfileRecord | null): boolean {
  return Boolean(profile);
}

export function getDoctorPortalRedirectTarget(input: {
  nextPath: string;
  userRole: string | null;
  profileComplete: boolean;
}): string | null {
  if (!input.userRole) {
    return buildAuthHref({ nextPath: input.nextPath, type: 'doctor' });
  }

  if (input.userRole !== 'doctor') {
    return buildAuthHref({ nextPath: input.nextPath, type: 'doctor' });
  }

  if (!input.profileComplete) {
    return '/doctor/onboarding';
  }

  return null;
}

export async function requireDoctorPageSession(nextPath: string): Promise<{
  user: User;
  profile: DoctorProfileRecord;
}> {
  const accessToken = await getAccessTokenFromRequestCookies();

  if (!accessToken) {
    redirect(buildAuthHref({ nextPath, type: 'doctor' }));
  }

  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    redirect(buildAuthHref({ nextPath, type: 'doctor' }));
  }

  const user = data.user;
  const role =
    typeof user.user_metadata?.role === 'string' ? user.user_metadata.role : null;
  const profile = await getDoctorProfileByUserId(user.id);
  const redirectTarget = getDoctorPortalRedirectTarget({
    nextPath,
    userRole: role,
    profileComplete: hasCompletedDoctorProfile(profile),
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  return {
    user,
    profile: profile as DoctorProfileRecord,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/doctor/lib/doctorServerSession.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/doctor/lib/doctorServerSession.ts src/features/doctor/lib/doctorServerSession.test.ts
git commit -m "feat: add doctor server session resolution"
```

### Task 4: Add Testable Initial-State Guards For Doctor Pages

**Files:**
- Create: `src/features/doctor/lib/doctorPortalInitialState.ts`
- Test: `src/features/doctor/lib/doctorPortalInitialState.test.ts`

- [ ] **Step 1: Write the failing initial-state guard tests**

Create `src/features/doctor/lib/doctorPortalInitialState.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  hasInitialAppointmentsData,
  hasInitialAvailabilityData,
  hasInitialDashboardData,
  hasInitialPatientsData,
} from '@/src/features/doctor/lib/doctorPortalInitialState';

test('dashboard guard requires both doctor and dashboard payloads', () => {
  assert.equal(hasInitialDashboardData({ doctor: null, dashboard: null }), false);
  assert.equal(
    hasInitialDashboardData({
      doctor: { authenticated: true, profile_complete: true },
      dashboard: { today_consultations_count: 1 },
    }),
    true
  );
});

test('appointments guard accepts a populated response object', () => {
  assert.equal(hasInitialAppointmentsData(null), false);
  assert.equal(hasInitialAppointmentsData({ doctor_name: 'Dr. A', appointments: [] }), true);
});

test('patients guard accepts an array even when empty', () => {
  assert.equal(hasInitialPatientsData(null), false);
  assert.equal(hasInitialPatientsData([]), true);
});

test('availability guard accepts slots payload with nullable recurring rule', () => {
  assert.equal(hasInitialAvailabilityData(null), false);
  assert.equal(hasInitialAvailabilityData({ slots: [], recurring_rule: null }), true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/doctor/lib/doctorPortalInitialState.test.ts`

Expected: FAIL because the helper module does not exist yet.

- [ ] **Step 3: Implement pure initial-state guard helpers**

Create `src/features/doctor/lib/doctorPortalInitialState.ts`:

```ts
export function hasInitialDashboardData(input: {
  doctor: { authenticated: true; profile_complete: boolean } | null;
  dashboard: Record<string, unknown> | null;
}): boolean {
  return Boolean(input.doctor?.authenticated && input.dashboard);
}

export function hasInitialAppointmentsData(
  input: { doctor_name: string; appointments: unknown[] } | null
): boolean {
  return Boolean(input && typeof input.doctor_name === 'string' && Array.isArray(input.appointments));
}

export function hasInitialPatientsData(input: unknown[] | null): boolean {
  return Array.isArray(input);
}

export function hasInitialAvailabilityData(
  input: { slots: unknown[]; recurring_rule: unknown | null } | null
): boolean {
  return Boolean(input && Array.isArray(input.slots) && 'recurring_rule' in input);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/doctor/lib/doctorPortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/doctor/lib/doctorPortalInitialState.ts src/features/doctor/lib/doctorPortalInitialState.test.ts
git commit -m "test: cover doctor portal initial state guards"
```

### Task 5: Server-Render `/doctor` And `/doctor/appointments`

**Files:**
- Modify: `app/doctor/page.tsx`
- Modify: `app/doctor/appointments/page.tsx`
- Modify: `src/features/doctor/components/DoctorPortalPage.tsx`
- Modify: `src/features/doctor/components/DoctorAppointmentsPage.tsx`
- Modify: `src/features/doctor/lib/doctorPortal.ts` only if a small loader export is needed

- [ ] **Step 1: Convert the dashboard page entry to an async server page**

Update `app/doctor/page.tsx`:

```tsx
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPortalPage from '@/src/features/doctor/components/DoctorPortalPage';
import { getDoctorDashboardData } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorRoute() {
  const { user, profile } = await requireDoctorPageSession('/doctor');
  const dashboard = await getDoctorDashboardData(user.id);
  const initialDoctor = {
    authenticated: true,
    user: {
      id: user.id,
      email: user.email ?? null,
      full_name:
        typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name
          : null,
    },
    profile_complete: true,
    profile: {
      slug: profile.slug,
      photo_path: profile.photo_path ?? null,
      photo_url: null,
      license_number: '',
      years_experience: 0,
      bio: '',
      languages: [],
      consultation_modes: [],
      verification_status: profile.verification_status,
      is_accepting_patients: profile.is_accepting_patients,
      fee_amount: null,
      fee_currency: null,
      specializations: [],
    },
  };

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorPortalPage
        initialDoctor={initialDoctor}
        initialDashboard={dashboard}
      />
    </>
  );
}
```

- [ ] **Step 2: Make `DoctorPortalPage` hydrate from server props first**

Update `src/features/doctor/components/DoctorPortalPage.tsx` to accept optional props:

```tsx
type DoctorPortalPageProps = {
  initialDoctor: Extract<DoctorMeResponse, { authenticated: true }> | null;
  initialDashboard: DoctorDashboardData | null;
};

export default function DoctorPortalPage({
  initialDoctor = null,
  initialDashboard = null,
}: DoctorPortalPageProps) {
  const [loading, setLoading] = useState(!hasInitialDashboardData({
    doctor: initialDoctor,
    dashboard: initialDashboard,
  }));
  const [doctor, setDoctor] = useState(initialDoctor);
  const [dashboard, setDashboard] = useState(initialDashboard);

  useEffect(() => {
    if (hasInitialDashboardData({ doctor: initialDoctor, dashboard: initialDashboard })) {
      return;
    }

    void loadDoctorPortalPage();
  }, [initialDashboard, initialDoctor, router]);
}
```

When building the server payload, keep the current `/api/doctor/me?view=dashboard` response shape so the component state does not need a structural rewrite.

- [ ] **Step 3: Convert the appointments page entry to an async server page**

Update `app/doctor/appointments/page.tsx`:

```tsx
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorAppointmentsPage from '@/src/features/doctor/components/DoctorAppointmentsPage';
import { getDoctorAppointmentsIndexData } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorAppointmentsRoute() {
  const { user } = await requireDoctorPageSession('/doctor/appointments');
  const appointmentsData = await getDoctorAppointmentsIndexData(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorAppointmentsPage initialAppointmentsData={appointmentsData} />
    </>
  );
}
```

- [ ] **Step 4: Make `DoctorAppointmentsPage` skip the mount fetch when server data exists**

Update `src/features/doctor/components/DoctorAppointmentsPage.tsx`:

```tsx
type DoctorAppointmentsPageProps = {
  initialAppointmentsData?: DoctorAppointmentsIndexResponse | null;
};

export default function DoctorAppointmentsPage({
  initialAppointmentsData = null,
}: DoctorAppointmentsPageProps) {
  const [loading, setLoading] = useState(!hasInitialAppointmentsData(initialAppointmentsData));
  const [appointmentsData, setAppointmentsData] = useState(initialAppointmentsData);

  useEffect(() => {
    if (hasInitialAppointmentsData(initialAppointmentsData)) {
      return;
    }

    void loadAppointmentsPage();
  }, [fetchAppointmentsData, initialAppointmentsData]);
}
```

Keep the post-reschedule refresh effect unchanged so mutations still refresh from the API.

- [ ] **Step 5: Verify dashboard and appointments flow**

Run: `npm test -- src/shared/lib/supabaseCookieStorage.test.ts src/shared/lib/serverSupabaseSession.test.ts src/features/doctor/lib/doctorServerSession.test.ts src/features/doctor/lib/doctorPortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/doctor/page.tsx app/doctor/appointments/page.tsx src/features/doctor/components/DoctorPortalPage.tsx src/features/doctor/components/DoctorAppointmentsPage.tsx src/features/doctor/lib/doctorPortal.ts
git commit -m "feat: server render doctor dashboard and appointments"
```

### Task 6: Server-Render `/doctor/patients` And `/doctor/availability`

**Files:**
- Modify: `app/doctor/patients/page.tsx`
- Modify: `app/doctor/availability/page.tsx`
- Modify: `src/features/doctor/components/DoctorPatientsPage.tsx`
- Modify: `src/features/doctor/components/DoctorAvailabilityPage.tsx`
- Modify: `src/features/doctor/lib/doctorPortal.ts` only if a loader export is needed

- [ ] **Step 1: Convert the patients page entry to an async server page**

Update `app/doctor/patients/page.tsx`:

```tsx
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPatientsPage from '@/src/features/doctor/components/DoctorPatientsPage';
import { listAssignedPatients } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorPatientsRoute() {
  const { user } = await requireDoctorPageSession('/doctor/patients');
  const patients = await listAssignedPatients(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorPatientsPage initialPatients={patients} />
    </>
  );
}
```

- [ ] **Step 2: Make `DoctorPatientsPage` use initial data without mount refetch**

Update `src/features/doctor/components/DoctorPatientsPage.tsx`:

```tsx
type DoctorPatientsPageProps = {
  initialPatients?: DoctorAssignedPatient[] | null;
};

export default function DoctorPatientsPage({
  initialPatients = null,
}: DoctorPatientsPageProps) {
  const [loading, setLoading] = useState(!hasInitialPatientsData(initialPatients));
  const [patients, setPatients] = useState(initialPatients ?? []);

  useEffect(() => {
    if (hasInitialPatientsData(initialPatients)) {
      return;
    }

    void loadPatients();
  }, [initialPatients]);
}
```

- [ ] **Step 3: Convert the availability page entry to an async server page**

Update `app/doctor/availability/page.tsx`:

```tsx
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorAvailabilityPage from '@/src/features/doctor/components/DoctorAvailabilityPage';
import { getDoctorAvailabilityPageData } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

export default async function DoctorAvailabilityRoute() {
  const { user } = await requireDoctorPageSession('/doctor/availability');
  const availability = await getDoctorAvailabilityPageData(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorAvailabilityPage initialAvailability={availability} />
    </>
  );
}
```

- [ ] **Step 4: Make `DoctorAvailabilityPage` hydrate from initial availability**

Update `src/features/doctor/components/DoctorAvailabilityPage.tsx`:

```tsx
type DoctorAvailabilityPageProps = {
  initialAvailability?: {
    slots: DoctorAvailabilitySlot[];
    recurring_rule: DoctorRecurringAvailabilityRule | null;
  } | null;
};

export default function DoctorAvailabilityPage({
  initialAvailability = null,
}: DoctorAvailabilityPageProps) {
  const [loading, setLoading] = useState(!hasInitialAvailabilityData(initialAvailability));
  const [slots, setSlots] = useState(initialAvailability?.slots ?? []);

  useEffect(() => {
    if (initialAvailability?.recurring_rule) {
      setSelectedWeekdays(initialAvailability.recurring_rule.weekdays);
      setStartTime(initialAvailability.recurring_rule.start_time.slice(0, 5));
      setEndTime(initialAvailability.recurring_rule.end_time.slice(0, 5));
      setTimeZone(initialAvailability.recurring_rule.timezone || 'Asia/Kolkata');
    }
  }, [initialAvailability]);

  useEffect(() => {
    if (hasInitialAvailabilityData(initialAvailability)) {
      return;
    }

    void loadSlots();
  }, [initialAvailability]);
}
```

Keep the existing create, update, and block mutation requests unchanged.

- [ ] **Step 5: Verify patients and availability flow**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/doctor/patients/page.tsx app/doctor/availability/page.tsx src/features/doctor/components/DoctorPatientsPage.tsx src/features/doctor/components/DoctorAvailabilityPage.tsx src/features/doctor/lib/doctorPortal.ts
git commit -m "feat: server render doctor patients and availability"
```

### Task 7: Final Regression And Browser Verification

**Files:**
- No code changes expected.

- [ ] **Step 1: Run focused automated verification**

Run: `npm test -- src/shared/lib/supabaseCookieStorage.test.ts src/shared/lib/serverSupabaseSession.test.ts src/features/doctor/lib/doctorServerSession.test.ts src/features/doctor/lib/doctorPortalInitialState.test.ts src/features/doctor/lib/doctorConsultationDetailHelpers.test.ts`

Expected: PASS.

- [ ] **Step 2: Run full type verification**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 3: Start the app and verify the scoped doctor routes manually**

Run: `npm run dev`

Open:
- `http://localhost:3000/doctor`
- `http://localhost:3000/doctor/appointments`
- `http://localhost:3000/doctor/patients`
- `http://localhost:3000/doctor/availability`

Expected:
- Signed-in doctors land directly on populated pages without the old route-gate loading screen.
- Signed-out sessions redirect to `/auth?type=doctor&next=...` before client bootstrapping.
- Incomplete doctor profiles redirect to `/doctor/onboarding`.
- Existing page mutations still work after hydration.

- [ ] **Step 4: Commit**

```bash
git add .
git commit -m "test: verify doctor cookie auth server rendering"
```
