# Admin Doctor Review Page Redesign

## Goal

Redesign the admin doctor review detail page at `/admin/doctors/[doctorUserId]` to more closely match the provided medical admin template screenshot, while preserving the existing data model, review actions, and admin workflows.

The redesign should specifically improve:

- The doctor profile hero area
- The "Profile Readiness / Directory and compliance checks" card
- The "Booking schedule overview" section
- The surrounding information layout so the page feels visually aligned with the reference

## Scope

This work applies to:

- `src/features/admin/components/AdminDoctorReviewPage.tsx`
- `src/features/admin/components/AdminPortalPage.module.css`

This redesign should remain an in-place page refactor rather than introducing a large new component tree unless a small helper extraction becomes clearly useful during implementation.

## Design Intent

The page should visually align with the screenshot's structure:

- A strong horizontal doctor profile hero card
- A wide primary availability card beneath it
- A narrower right-side support rail for "About" and readiness/compliance information
- Cleaner and more intentional section hierarchy across the rest of the page

The result should feel like a premium doctor-detail admin view rather than a stack of generic panels.

## Layout Changes

### 1. Doctor Hero

Replace the current top summary presentation with a screenshot-style horizontal doctor profile hero.

The hero should include:

- Doctor avatar or initials fallback
- Doctor name
- Specialty label or similar professional tag
- Credentials and short professional summary if available
- Clinic or location context
- Availability/status indicator
- Consultation fee summary
- Primary review/admin action area

Visual direction:

- Wider, flatter, more profile-centric card
- Clear left-to-right information flow
- Charge/action content aligned to the right, similar to the screenshot
- Better spacing and hierarchy than the current stacked presentation

### 2. Main Content Split

Below the hero, restructure the page into two columns:

- Left column: availability, bio, education, awards, certifications, and other long-form profile content
- Right column: "About" details and the redesigned readiness/compliance audit panel

This should more closely mirror the screenshot's broad content-left, support-right composition.

### 3. Availability Section

Replace the current two-card "Booking schedule overview" area with a single wide availability panel styled closely after the screenshot.

The section should include:

- A stronger title such as "Availability"
- Weekday columns across the card
- Stacked time chips within active days
- Clear visual distinction between active days and days without schedule coverage

The top of the availability area may also surface compact summary metadata, such as:

- Next bookable slot
- Mode
- Timezone

but the primary visual focus should be the weekday grid.

## Availability Data Mapping

The redesign must use the existing availability data already loaded by the page.

Expected behavior:

- If recurring availability exists with one recurring start/end window and a list of weekdays, render that time range as a chip in each selected weekday column.
- Unselected weekdays should render muted empty states instead of disappearing.
- If future-slot data exists, surface the next bookable slot summary above or alongside the grid.
- If no recurring schedule exists, render a graceful empty state inside the same card layout rather than reverting to the old two-card summary.

If the current data only supports one time range for the selected weekdays, the UI should still be structured in a way that can later support multiple time chips per day without redesign.

## Readiness / Compliance Redesign

Replace the current banner-like "Profile Readiness" section with an audit-style panel that is visually stronger and more operational.

The panel should include:

- A clear readiness status
- A completion/readiness score or percentage derived from available required checks
- A concise audit summary
- Pass/fail checklist rows
- A dedicated "Needs attention" grouping for missing required fields

Suggested checks include:

- Ready for directory status
- Verification/review status
- Required profile fields completeness
- Core discoverability/profile essentials already available in the loaded doctor record

Presentation rules:

- Passed checks should use a positive treatment
- Missing or blocked checks should use warning/danger treatment
- Missing required fields should remain highly visible and easy to scan

The panel should feel closer to a review checklist than a generic success/warning message.

## About Rail

The right-side support column should visually resemble the screenshot's "About" card style where possible using existing data.

The rail can include currently available doctor detail fields such as:

- Email
- Experience
- Consultation fee
- Languages
- Clinic/location-related details
- Other profile metadata already present in the record

If a specific screenshot field does not exist in the current backend data, the layout should not fabricate it.

## Lower Content Restyling

Existing lower sections should be visually restyled to align with the new screenshot-inspired layout language.

Examples:

- Bio
- Education
- Awards
- Certifications
- Other detail sections already rendered on the page

These sections do not need to replicate the screenshot exactly field-for-field, but they should adopt a more cohesive card rhythm, spacing system, and visual hierarchy so the page feels unified.

## Missing Data and Fallback Rules

The redesign must not depend on new backend fields.

Fallback behavior:

- Missing hero metadata should render as muted placeholders or omitted sub-lines without breaking layout
- Missing recurring availability should render a polished empty availability card
- Missing readiness items should be highlighted in the audit panel
- Missing secondary profile data in the right rail should degrade gracefully without collapsing the overall composition

The page should still look deliberate when data is incomplete.

## Implementation Approach

Recommended implementation approach:

1. Rework the JSX inside `AdminDoctorReviewPage.tsx` to reflect the screenshot-like hierarchy.
2. Extend `AdminPortalPage.module.css` with dedicated doctor-detail layout and card styles.
3. Keep the existing hooks and formatting helpers.
4. Add lightweight derived view-model logic only where needed for:
   - Weekday availability rendering
   - Readiness scoring/check rows
   - Hero summary text and fallback presentation

Avoid introducing unnecessary architectural churn during this redesign.

## Testing Strategy

Implementation should be verified with:

1. A render/state check for a doctor with recurring availability.
2. A render/state check for a doctor with no recurring schedule.
3. A readiness-state check for:
   - Ready-for-directory doctors
   - Doctors with missing required fields
4. A manual browser pass on:
   - `http://localhost:3000/admin/doctors/7fcf22ed-e913-48d5-b234-c110207b3805`

Manual verification should confirm:

- The layout more closely matches the screenshot
- The availability section reads as a weekly visual schedule
- The readiness panel feels audit-oriented and easier to review
- The page remains usable on smaller screens

## Out of Scope

The redesign should not include:

- Backend schema changes
- New API endpoints
- Fabricated doctor fields not already available from the current record
- A full rewrite of unrelated admin page systems

## Success Criteria

The redesign is successful if:

- The page structure is visibly closer to the provided screenshot
- The readiness card is more useful for admin approval decisions
- The schedule overview reads as a visual availability board rather than two summary cards
- The rest of the page feels stylistically aligned with the new layout
- Existing review workflows and page data continue to function
