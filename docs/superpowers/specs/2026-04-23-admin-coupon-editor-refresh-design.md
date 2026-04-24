# Admin Coupon Editor Refresh

## Summary

Refresh the `/admin/coupons/add-new` and `/admin/coupons/[couponId]/edit` experiences so they feel like deliberate admin tooling instead of a generic stacked form. The new UI should separate business rules from expiry scheduling, replace the raw `datetime-local` control with a calendar-first date picker and dedicated time selection flow, and keep both routes visually consistent while respecting the existing admin shell language.

## Goals

- Improve the visual quality of the add and edit coupon pages.
- Make expiry configuration easier to understand and faster to use.
- Replace the raw browser date-time field with a calendar-like UI.
- Keep add and edit flows structurally identical so admins do not relearn the page.
- Preserve existing API contracts and form payloads.

## Non-Goals

- Changing coupon validation rules or persistence behavior.
- Adding coupon code renaming on edit.
- Introducing a multi-page wizard.
- Adding a third-party date picker dependency.

## Current Problems

- The editor is presented as a flat stack of generic inputs inside a reused toolbar layout.
- `Expires at` uses `datetime-local`, which feels low-quality and inconsistent with the rest of the admin UI.
- Coupon identity, discount configuration, expiry scheduling, and notes all compete visually.
- Edit mode shows the locked coupon code as a disabled text field rather than as a stable identity block.

## Design Decisions

### 1. One-page editor with clearer grouping

The editor remains a single page, but the content is reorganized into distinct sections:

- a top hero block for coupon identity and discount configuration
- a two-step expiry scheduler
- a secondary details area for limits and notes
- a compact summary / action area

This keeps the flow simple while creating stronger visual hierarchy.

### 2. Two-step expiry scheduler

Expiry scheduling is split into two ordered sections:

#### Step 1: Choose date

- Show a calendar card with the current month.
- Support previous / next month navigation.
- Allow clicking a date cell to select the expiry date.
- Show a `No expiry` toggle that clears any selected expiry state.
- Show quick actions above or beside the calendar:
  - `End of today`
  - `End of week`
  - `End of month`

If a quick action is chosen, it sets both the date and the recommended time.

#### Step 2: Choose time

- Present time only after a date is selected and `No expiry` is not active.
- Provide a grid of common expiry times such as:
  - `09:00`
  - `12:00`
  - `18:00`
  - `23:59`
- Also provide a precise `time` input for exact minute selection.
- Keep the selected time visually highlighted when a preset is active.

If `No expiry` is selected, the time section becomes visually muted and non-interactive with a brief explanation.

### 3. Stronger summary feedback

The page should continuously summarize the final expiry decision in plain language:

- `No expiry`
- `Expires on 23 Apr 2026 at 11:59 PM`

The summary area should also show:

- coupon status for edit mode
- discount description
- redemption limit summary

### 4. Add and edit page parity

Add and edit pages should share the same visual structure and component layout.

Differences:

- Add mode shows an editable coupon code input in the identity area.
- Edit mode shows the coupon code as a read-only identity block.
- Edit mode may also show the current status badge such as `Active` or `Retired`.

## Layout

### Desktop

- Use a two-column page structure.
- Left column:
  - coupon identity and discount configuration
  - date step
  - time step
  - notes and redemption limit
- Right column:
  - sticky summary panel
  - primary action
  - supporting helper copy

### Mobile

- Collapse to a single-column stack.
- Preserve the same order:
  1. identity and discount
  2. date step
  3. time step
  4. secondary details
  5. summary and submit

## Visual Language

- Reuse the existing admin shell palette and panel treatment.
- Borrow visual cues from the doctor availability calendar rather than introducing a completely different calendar style.
- Use more intentional cards, stronger section titles, and clearer step labels.
- Avoid a cramped toolbar appearance.

## Interaction Details

- Selecting a date updates the live summary immediately.
- Selecting a time updates the live summary immediately.
- Changing to `No expiry` clears the chosen date and time values from the submission payload.
- Choosing a quick action should visibly select the resulting date and time state.
- Switching from flat discount to percentage should keep currency visually de-emphasized or disabled.

## Data And Submission Behavior

The UI continues to submit the same `AdminCouponFormValues` shape:

- `code`
- `discount_type`
- `discount_value`
- `currency`
- `expires_at`
- `max_redemptions`
- `notes`

Internally, the form may temporarily track date and time separately for UI purposes, but before submission they must be recombined into the existing `expires_at` string format already expected by the page handlers.

Rules:

- `No expiry` submits `expires_at` as an empty string.
- Date without a chosen time should default to the currently selected time preset or a safe default of `23:59`.
- Existing edit values should hydrate both the date and time state from the saved timestamp.

## Accessibility

- Calendar cells must be keyboard reachable buttons.
- The selected date and time must have clear visual and semantic states.
- The summary text should remain readable without relying only on color.
- Disabled time controls under `No expiry` should be announced correctly.

## Testing And Verification

- Verify add and edit pages render the new layout without type errors.
- Verify existing create and update submissions still send the expected payload.
- Verify `No expiry` clears the timestamp.
- Verify loading existing coupons hydrates the calendar and time state correctly.
- Verify mobile stacking keeps the step order intact.

## Implementation Notes

- Prefer extending `AdminCouponEditorForm.tsx` instead of splitting the UI across separate add and edit implementations.
- Add helper functions for:
  - month grid generation
  - quick expiry preset calculation
  - converting between form `expires_at` and separate date / time UI state
- Keep styling inside `AdminPortalPage.module.css` unless a new focused module becomes clearly necessary.
