# Auth Page Role-First Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Change the public auth page so users first choose `Patient` or `Doctor`, then transition into a role-specific auth step with animated navigation and a back control.

**Architecture:** Keep the existing `/auth` page and auth handlers intact, but split the UI into focused step components inside `AuthPage.tsx`. Add a small `authStep` state machine plus directional animation classes, and cover the new structure with focused auth-page tests.

**Tech Stack:** Next.js, React, TypeScript, CSS modules, Node test runner with `--experimental-strip-types`

---

### Task 1: Lock the new flow with failing tests

**Files:**
- Modify: `src/features/public/auth/AuthPageOtp.test.ts`
- Test: `src/features/public/auth/AuthPageOtp.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
test('public auth page introduces a role-first step and back navigation', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /type AuthStep = "role" \| "form"/);
  assert.match(source, /const \[authStep, setAuthStep\] = useState<AuthStep>\("role"\)/);
  assert.match(source, /Choose whether you're continuing as a patient or a doctor\./);
  assert.match(source, /Continue as \{userType === "patient" \? "Patient" : "Doctor"\}/);
  assert.match(source, />\s*Back\s*</);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/public/auth/AuthPageOtp.test.ts`
Expected: FAIL because the role-first step state and copy do not exist yet.

- [ ] **Step 3: Write minimal implementation**

```ts
type AuthStep = "role" | "form";

const [authStep, setAuthStep] = useState<AuthStep>("role");
```

Add a role-selection step with helper copy, a back button in the form step, and role-specific heading text.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/public/auth/AuthPageOtp.test.ts`
Expected: PASS for the new role-first flow test.

### Task 2: Refactor auth UI into focused step components

**Files:**
- Modify: `src/features/public/auth/AuthPage.tsx`
- Test: `src/features/public/auth/AuthPageOtp.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
test('public auth page keeps sign-in and sign-up inside the role-specific form step', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');

  assert.match(source, /function RoleSelectStep/);
  assert.match(source, /function RoleAuthStep/);
  assert.match(source, /authStep === "role" \? \(/);
  assert.match(source, /mode !== "forgot" \? \(/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/public/auth/AuthPageOtp.test.ts`
Expected: FAIL because the extracted step components are not present.

- [ ] **Step 3: Write minimal implementation**

```ts
function RoleSelectStep(...) { ... }
function RoleAuthStep(...) { ... }
```

Move the two-step UI into focused components while keeping submission logic in `AuthPage`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/public/auth/AuthPageOtp.test.ts`
Expected: PASS for the structure tests.

### Task 3: Add directional step animation and back-reset behavior

**Files:**
- Modify: `src/features/public/auth/AuthPage.tsx`
- Modify: `src/features/public/auth/AuthPage.module.css`
- Test: `src/features/public/auth/AuthPageOtp.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
test('public auth page includes animated auth stage hooks', () => {
  const source = readSource('src/features/public/auth/AuthPage.tsx');
  const styles = readSource('src/features/public/auth/AuthPage.module.css');

  assert.match(source, /authStepDirection/);
  assert.match(source, /styles\.stageForward/);
  assert.match(source, /styles\.stageBackward/);
  assert.match(styles, /\.stageForward/);
  assert.match(styles, /\.stageBackward/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/public/auth/AuthPageOtp.test.ts`
Expected: FAIL because the animated stage hooks and classes do not exist yet.

- [ ] **Step 3: Write minimal implementation**

```ts
const [authStepDirection, setAuthStepDirection] = useState<"forward" | "backward">("forward");
```

Add stage container classes and reduced-motion-safe CSS transitions. Reset OTP progress and transient banners when returning from the form step to role selection.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/public/auth/AuthPageOtp.test.ts`
Expected: PASS for the animation hooks test.

### Task 4: Verify the changed auth page

**Files:**
- Modify: `src/features/public/auth/AuthPage.tsx`
- Modify: `src/features/public/auth/AuthPage.module.css`
- Modify: `src/features/public/auth/AuthPageOtp.test.ts`

- [ ] **Step 1: Run targeted auth tests**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/public/auth/AuthPageOtp.test.ts`
Expected: PASS with all auth page tests green.

- [ ] **Step 2: Run typecheck**

Run: `npm run typecheck`
Expected: Either PASS or the same pre-existing unrelated `TwilioVideoRoom.tsx` type error already present in the workspace.

- [ ] **Step 3: Review diff for scope**

Run: `git diff -- src/features/public/auth/AuthPage.tsx src/features/public/auth/AuthPage.module.css src/features/public/auth/AuthPageOtp.test.ts`
Expected: Only auth-page flow, animation, and test coverage changes.
