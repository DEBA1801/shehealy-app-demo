# Auth Page Role-First Flow Design

## Goal

Change the public auth experience so users first choose whether they are continuing as a `Patient` or a `Doctor`. After that choice, the page should transition into the role-specific auth step, where both `Sign-in` and `Sign-up` tabs remain available.

## User Experience

### Step 1: Role selection

The first screen shows only:

- a `Patient` card
- a `Doctor` card
- a short helper line explaining that the user will choose `Sign-in` or `Sign-up` next
- the existing lightweight public navigation

This step should not show auth fields, password toggles, OTP inputs, or sign-in/sign-up tabs.

### Step 2: Role-specific auth

After choosing a role, the page advances to a second step that shows:

- a visible `Back` control to return to role selection
- role context text such as `Continue as Patient` or `Continue as Doctor`
- both `Sign-in` and `Sign-up` tabs
- the existing auth form system, including OTP and password fallback

The chosen role persists while switching between `Sign-in`, `Sign-up`, and `Forgot password`.

### Back behavior

When the user taps `Back` from the role-specific auth step:

- the page returns to role selection
- transient form state is cleared as needed
- OTP verification progress is reset so stale code state does not leak across role changes
- transient error and info banners are cleared

## Component Design

The auth route remains a single page. Internally, the UI is split into focused components:

- `AuthPage`
  Owns shared state, redirect logic, form submission handlers, and route integration.
- `RoleSelectStep`
  Renders the first-step role selection UI.
- `RoleAuthStep`
  Renders the second-step role-specific auth UI, including tabs, back control, and existing forms.
- `AnimatedAuthStage`
  Wraps step rendering and applies directional transitions.

This keeps business logic centralized while making the UI easier to maintain and animate.

## State Model

The page should use a small shared state model:

- `authStep`: `"role" | "form"`
- `userType`: `"patient" | "doctor"`
- `mode`: `"signin" | "signup" | "forgot"`

Existing auth state remains shared in `AuthPage`, including:

- OTP request and verification state
- password fallback state
- user-entered form values
- loading, error, and info states

## Animation Design

The flow should feel guided and calm rather than flashy.

### Forward transition

When moving from role selection to the auth form:

- the current step fades and slides slightly left
- the next step fades in and slides from the right

### Back transition

When returning to role selection:

- the motion reverses direction so the interaction feels spatially consistent

### Interaction polish

- role cards should keep soft hover and press feedback
- reduced motion users should receive simplified fades or no directional movement

The implementation may use the existing CSS motion approach or `framer-motion`, but the preferred direction is the smallest maintainable solution that fits the current page.

## Reuse And Constraints

The existing auth behavior should remain intact:

- OTP sign-in/sign-up behavior
- password fallback
- forgot password flow
- patient consent requirements
- redirect and destination logic
- role-based onboarding and destination handling

This design changes the order and presentation of the flow, not the underlying auth capabilities.

## Testing

Add or update focused structure tests to verify:

- the landing step only shows role selection content
- selecting a role advances to the auth form step
- the second step exposes both `Sign-in` and `Sign-up`
- the `Back` control returns to role selection
- sign-in affordances such as password fallback remain available in the correct step
- stale OTP verification state is not reused after returning and choosing another role

## Scope Notes

This change is intentionally limited to the public auth page flow and its related styles/tests. It does not introduce new routes, backend auth behavior, or role rules.
