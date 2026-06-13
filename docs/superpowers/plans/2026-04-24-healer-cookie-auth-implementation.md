# Healer Cookie Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the healer portal's first-load auth and data fetch for `/healer`, `/healer/appointments`, `/healer/healies`, and `/healer/availability` from client-only session bootstrapping to cookie-readable server rendering.

**Architecture:** Keep Supabase browser sign-in in place, but replace the current sessionStorage-only persistence with a browser storage layer that mirrors the serialized session into a cookie. Add server helpers that read that cookie, resolve the authenticated healer, and return redirect decisions for healer pages. Convert the four high-traffic healer page entries into server-rendered shells that load initial data on the server and hydrate the existing client components through additive `initial*` props.

**Tech Stack:** Next.js App Router, React client/server components, TypeScript, Supabase JS, Node test runner, existing healer portal data loaders in `src/features/healer/lib/healerPortal.ts`.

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
- `src/features/healer/lib/healerServerSession.ts`
  - New healer-specific server helper layer for healer auth, onboarding checks, and server-side redirect decisions.
- `src/features/healer/lib/healerServerSession.test.ts`
  - Tests for signed-out, wrong-role, incomplete-profile, and valid-healer outcomes.
- `app/healer/page.tsx`
  - Convert to async server page that resolves healer auth, loads initial dashboard data, and renders `HealerPortalPage` with initial props.
- `app/healer/appointments/page.tsx`
  - Convert to async server page that resolves healer auth and loads `HealerAppointmentsIndexResponse`.
- `app/healer/healies/page.tsx`
  - Convert to async server page that resolves healer auth and loads assigned healies.
- `app/healer/availability/page.tsx`
  - Convert to async server page that resolves healer auth and loads availability state.
- `src/features/healer/components/HealerPortalPage.tsx`
  - Accept `initialHealer` and `initialDashboard`; skip the first client fetch when those props are present.
- `src/features/healer/components/HealerAppointmentsPage.tsx`
  - Accept `initialAppointmentsData`; use it as the initial state and avoid mount refetch when provided.
- `src/features/healer/components/HealerHealiesPage.tsx`
  - Accept `initialHealies`; use it as initial state and avoid mount refetch when provided.
- `src/features/healer/components/HealerAvailabilityPage.tsx`
  - Accept `initialAvailability`; initialize slots and recurring rule state from it and avoid mount refetch when provided.
- `src/features/healer/lib/healerPortalInitialState.ts`
  - New pure helper module for "has usable initial data" checks so the fetch-skipping behavior is testable without a React test harness.
- `src/features/healer/lib/healerPortalInitialState.test.ts`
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
      '{"access_token":"healer-access","refresh_token":"healer-refresh"}'
    ),
    'healer-access'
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

### Task 3: Add Healer Server Auth Resolution And Redirect Decisions

**Files:**
- Create: `src/features/healer/lib/healerServerSession.ts`
- Test: `src/features/healer/lib/healerServerSession.test.ts`
- Modify: `src/features/healer/lib/healerAuth.ts` only if a shared helper export is needed

- [ ] **Step 1: Write the failing healer server session tests**

Create `src/features/healer/lib/healerServerSession.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getHealerPortalRedirectTarget,
  hasCompletedHealerProfile,
} from '@/src/features/healer/lib/healerServerSession';

test('hasCompletedHealerProfile returns false for null profiles', () => {
  assert.equal(hasCompletedHealerProfile(null), false);
});

test('healer routes redirect signed-out users to healer auth', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer',
      userRole: null,
      profileComplete: false,
    }),
    '/auth?type=healer&next=%2Fhealer'
  );
});

test('healer routes redirect incomplete healers to onboarding', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer/healies',
      userRole: 'healer',
      profileComplete: false,
    }),
    '/healer/onboarding'
  );
});

test('healer routes allow complete healers through', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer/availability',
      userRole: 'healer',
      profileComplete: true,
    }),
    null
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/healer/lib/healerServerSession.test.ts`

Expected: FAIL because the server auth helper module does not exist yet.

- [ ] **Step 3: Implement healer server auth helpers**

Create `src/features/healer/lib/healerServerSession.ts`:

```ts
import 'server-only';

import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';

import { supabaseServer } from '@/lib/supabase-server';
import { getHealerProfileByUserId, type HealerProfileRecord } from '@/src/features/healer/lib/healerAuth';
import { getAccessTokenFromRequestCookies } from '@/src/shared/lib/serverSupabaseSession';
import { buildAuthHref, resolveAuthenticatedDestination } from '@/src/shared/lib/authRouting';

export function hasCompletedHealerProfile(profile: HealerProfileRecord | null): boolean {
  return Boolean(profile);
}

export function getHealerPortalRedirectTarget(input: {
  nextPath: string;
  userRole: string | null;
  profileComplete: boolean;
}): string | null {
  if (!input.userRole) {
    return buildAuthHref({ nextPath: input.nextPath, type: 'healer' });
  }

  if (input.userRole !== 'healer') {
    return buildAuthHref({ nextPath: input.nextPath, type: 'healer' });
  }

  if (!input.profileComplete) {
    return '/healer/onboarding';
  }

  return null;
}

export async function requireHealerPageSession(nextPath: string): Promise<{
  user: User;
  profile: HealerProfileRecord;
}> {
  const accessToken = await getAccessTokenFromRequestCookies();

  if (!accessToken) {
    redirect(buildAuthHref({ nextPath, type: 'healer' }));
  }

  const { data, error } = await supabaseServer.auth.getUser(accessToken);

  if (error || !data.user) {
    redirect(buildAuthHref({ nextPath, type: 'healer' }));
  }

  const user = data.user;
  const role =
    typeof user.user_metadata?.role === 'string' ? user.user_metadata.role : null;
  const profile = await getHealerProfileByUserId(user.id);
  const redirectTarget = getHealerPortalRedirectTarget({
    nextPath,
    userRole: role,
    profileComplete: hasCompletedHealerProfile(profile),
  });

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  return {
    user,
    profile: profile as HealerProfileRecord,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/healer/lib/healerServerSession.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/healer/lib/healerServerSession.ts src/features/healer/lib/healerServerSession.test.ts
git commit -m "feat: add healer server session resolution"
```

### Task 4: Add Testable Initial-State Guards For Healer Pages

**Files:**
- Create: `src/features/healer/lib/healerPortalInitialState.ts`
- Test: `src/features/healer/lib/healerPortalInitialState.test.ts`

- [ ] **Step 1: Write the failing initial-state guard tests**

Create `src/features/healer/lib/healerPortalInitialState.test.ts`:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  hasInitialAppointmentsData,
  hasInitialAvailabilityData,
  hasInitialDashboardData,
  hasInitialHealiesData,
} from '@/src/features/healer/lib/healerPortalInitialState';

test('dashboard guard requires both healer and dashboard payloads', () => {
  assert.equal(hasInitialDashboardData({ healer: null, dashboard: null }), false);
  assert.equal(
    hasInitialDashboardData({
      healer: { authenticated: true, profile_complete: true },
      dashboard: { today_consultations_count: 1 },
    }),
    true
  );
});

test('appointments guard accepts a populated response object', () => {
  assert.equal(hasInitialAppointmentsData(null), false);
  assert.equal(hasInitialAppointmentsData({ healer_name: 'Dr. A', appointments: [] }), true);
});

test('healies guard accepts an array even when empty', () => {
  assert.equal(hasInitialHealiesData(null), false);
  assert.equal(hasInitialHealiesData([]), true);
});

test('availability guard accepts slots payload with nullable recurring rule', () => {
  assert.equal(hasInitialAvailabilityData(null), false);
  assert.equal(hasInitialAvailabilityData({ slots: [], recurring_rule: null }), true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/healer/lib/healerPortalInitialState.test.ts`

Expected: FAIL because the helper module does not exist yet.

- [ ] **Step 3: Implement pure initial-state guard helpers**

Create `src/features/healer/lib/healerPortalInitialState.ts`:

```ts
export function hasInitialDashboardData(input: {
  healer: { authenticated: true; profile_complete: boolean } | null;
  dashboard: Record<string, unknown> | null;
}): boolean {
  return Boolean(input.healer?.authenticated && input.dashboard);
}

export function hasInitialAppointmentsData(
  input: { healer_name: string; appointments: unknown[] } | null
): boolean {
  return Boolean(input && typeof input.healer_name === 'string' && Array.isArray(input.appointments));
}

export function hasInitialHealiesData(input: unknown[] | null): boolean {
  return Array.isArray(input);
}

export function hasInitialAvailabilityData(
  input: { slots: unknown[]; recurring_rule: unknown | null } | null
): boolean {
  return Boolean(input && Array.isArray(input.slots) && 'recurring_rule' in input);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/healer/lib/healerPortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/healer/lib/healerPortalInitialState.ts src/features/healer/lib/healerPortalInitialState.test.ts
git commit -m "test: cover healer portal initial state guards"
```

### Task 5: Server-Render `/healer` And `/healer/appointments`

**Files:**
- Modify: `app/healer/page.tsx`
- Modify: `app/healer/appointments/page.tsx`
- Modify: `src/features/healer/components/HealerPortalPage.tsx`
- Modify: `src/features/healer/components/HealerAppointmentsPage.tsx`
- Modify: `src/features/healer/lib/healerPortal.ts` only if a small loader export is needed

- [ ] **Step 1: Convert the dashboard page entry to an async server page**

Update `app/healer/page.tsx`:

```tsx
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerPortalPage from '@/src/features/healer/components/HealerPortalPage';
import { getHealerDashboardData } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerRoute() {
  const { user, profile } = await requireHealerPageSession('/healer');
  const dashboard = await getHealerDashboardData(user.id);
  const initialHealer = {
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
      is_accepting_healies: profile.is_accepting_healies,
      fee_amount: null,
      fee_currency: null,
      specializations: [],
    },
  };

  return (
    <>
      <ScrollToTopOnMount />
      <HealerPortalPage
        initialHealer={initialHealer}
        initialDashboard={dashboard}
      />
    </>
  );
}
```

- [ ] **Step 2: Make `HealerPortalPage` hydrate from server props first**

Update `src/features/healer/components/HealerPortalPage.tsx` to accept optional props:

```tsx
type HealerPortalPageProps = {
  initialHealer: Extract<HealerMeResponse, { authenticated: true }> | null;
  initialDashboard: HealerDashboardData | null;
};

export default function HealerPortalPage({
  initialHealer = null,
  initialDashboard = null,
}: HealerPortalPageProps) {
  const [loading, setLoading] = useState(!hasInitialDashboardData({
    healer: initialHealer,
    dashboard: initialDashboard,
  }));
  const [healer, setHealer] = useState(initialHealer);
  const [dashboard, setDashboard] = useState(initialDashboard);

  useEffect(() => {
    if (hasInitialDashboardData({ healer: initialHealer, dashboard: initialDashboard })) {
      return;
    }

    void loadHealerPortalPage();
  }, [initialDashboard, initialHealer, router]);
}
```

When building the server payload, keep the current `/api/healer/me?view=dashboard` response shape so the component state does not need a structural rewrite.

- [ ] **Step 3: Convert the appointments page entry to an async server page**

Update `app/healer/appointments/page.tsx`:

```tsx
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerAppointmentsPage from '@/src/features/healer/components/HealerAppointmentsPage';
import { getHealerAppointmentsIndexData } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerAppointmentsRoute() {
  const { user } = await requireHealerPageSession('/healer/appointments');
  const appointmentsData = await getHealerAppointmentsIndexData(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerAppointmentsPage initialAppointmentsData={appointmentsData} />
    </>
  );
}
```

- [ ] **Step 4: Make `HealerAppointmentsPage` skip the mount fetch when server data exists**

Update `src/features/healer/components/HealerAppointmentsPage.tsx`:

```tsx
type HealerAppointmentsPageProps = {
  initialAppointmentsData?: HealerAppointmentsIndexResponse | null;
};

export default function HealerAppointmentsPage({
  initialAppointmentsData = null,
}: HealerAppointmentsPageProps) {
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

Run: `npm test -- src/shared/lib/supabaseCookieStorage.test.ts src/shared/lib/serverSupabaseSession.test.ts src/features/healer/lib/healerServerSession.test.ts src/features/healer/lib/healerPortalInitialState.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/healer/page.tsx app/healer/appointments/page.tsx src/features/healer/components/HealerPortalPage.tsx src/features/healer/components/HealerAppointmentsPage.tsx src/features/healer/lib/healerPortal.ts
git commit -m "feat: server render healer dashboard and appointments"
```

### Task 6: Server-Render `/healer/healies` And `/healer/availability`

**Files:**
- Modify: `app/healer/healies/page.tsx`
- Modify: `app/healer/availability/page.tsx`
- Modify: `src/features/healer/components/HealerHealiesPage.tsx`
- Modify: `src/features/healer/components/HealerAvailabilityPage.tsx`
- Modify: `src/features/healer/lib/healerPortal.ts` only if a loader export is needed

- [ ] **Step 1: Convert the healies page entry to an async server page**

Update `app/healer/healies/page.tsx`:

```tsx
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerHealiesPage from '@/src/features/healer/components/HealerHealiesPage';
import { listAssignedHealies } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerHealiesRoute() {
  const { user } = await requireHealerPageSession('/healer/healies');
  const healies = await listAssignedHealies(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerHealiesPage initialHealies={healies} />
    </>
  );
}
```

- [ ] **Step 2: Make `HealerHealiesPage` use initial data without mount refetch**

Update `src/features/healer/components/HealerHealiesPage.tsx`:

```tsx
type HealerHealiesPageProps = {
  initialHealies?: HealerAssignedHealie[] | null;
};

export default function HealerHealiesPage({
  initialHealies = null,
}: HealerHealiesPageProps) {
  const [loading, setLoading] = useState(!hasInitialHealiesData(initialHealies));
  const [healies, setHealies] = useState(initialHealies ?? []);

  useEffect(() => {
    if (hasInitialHealiesData(initialHealies)) {
      return;
    }

    void loadHealies();
  }, [initialHealies]);
}
```

- [ ] **Step 3: Convert the availability page entry to an async server page**

Update `app/healer/availability/page.tsx`:

```tsx
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerAvailabilityPage from '@/src/features/healer/components/HealerAvailabilityPage';
import { getHealerAvailabilityPageData } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

export default async function HealerAvailabilityRoute() {
  const { user } = await requireHealerPageSession('/healer/availability');
  const availability = await getHealerAvailabilityPageData(user.id);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerAvailabilityPage initialAvailability={availability} />
    </>
  );
}
```

- [ ] **Step 4: Make `HealerAvailabilityPage` hydrate from initial availability**

Update `src/features/healer/components/HealerAvailabilityPage.tsx`:

```tsx
type HealerAvailabilityPageProps = {
  initialAvailability?: {
    slots: HealerAvailabilitySlot[];
    recurring_rule: HealerRecurringAvailabilityRule | null;
  } | null;
};

export default function HealerAvailabilityPage({
  initialAvailability = null,
}: HealerAvailabilityPageProps) {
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

- [ ] **Step 5: Verify healies and availability flow**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/healer/healies/page.tsx app/healer/availability/page.tsx src/features/healer/components/HealerHealiesPage.tsx src/features/healer/components/HealerAvailabilityPage.tsx src/features/healer/lib/healerPortal.ts
git commit -m "feat: server render healer healies and availability"
```

### Task 7: Final Regression And Browser Verification

**Files:**
- No code changes expected.

- [ ] **Step 1: Run focused automated verification**

Run: `npm test -- src/shared/lib/supabaseCookieStorage.test.ts src/shared/lib/serverSupabaseSession.test.ts src/features/healer/lib/healerServerSession.test.ts src/features/healer/lib/healerPortalInitialState.test.ts src/features/healer/lib/healerConsultationDetailHelpers.test.ts`

Expected: PASS.

- [ ] **Step 2: Run full type verification**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 3: Start the app and verify the scoped healer routes manually**

Run: `npm run dev`

Open:
- `http://localhost:3000/healer`
- `http://localhost:3000/healer/appointments`
- `http://localhost:3000/healer/healies`
- `http://localhost:3000/healer/availability`

Expected:
- Signed-in healers land directly on populated pages without the old route-gate loading screen.
- Signed-out sessions redirect to `/auth?type=healer&next=...` before client bootstrapping.
- Incomplete healer profiles redirect to `/healer/onboarding`.
- Existing page mutations still work after hydration.

- [ ] **Step 4: Commit**

```bash
git add .
git commit -m "test: verify healer cookie auth server rendering"
```
