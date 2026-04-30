# Twilio Video Consultations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build appointment-owned Twilio Video consultations for SheHealy, with paid access after payment verification, free access immediately, role-scoped tokens, portal join actions, and authenticated video pages.

**Architecture:** Add a focused shared video consultation domain module backed by `appointment_video_rooms`. Appointment/payment flows call room creation only after eligibility. Patient and doctor APIs issue short-lived Twilio tokens, and client pages dynamically load `twilio-video` for the call UI.

**Tech Stack:** Next.js 16 App Router, React 19 client components, Supabase service-role server client, Supabase SQL migrations, Twilio Node SDK, Twilio Video JS SDK, Node test runner.

---

## File Structure

- Create `supabase/migrations/20260430153000_add_appointment_video_rooms.sql`: database table, indexes, grants, RLS policies.
- Create `src/shared/lib/videoConsultations.ts`: eligibility, access-state, Twilio config, room creation, token generation.
- Create `src/shared/lib/videoConsultations.test.ts`: unit tests for eligibility, access state, room naming, TTL shaping, config failures.
- Modify `src/shared/lib/appointments.ts`: create rooms for free video appointments and expose video access data on patient appointment details.
- Modify `src/shared/lib/payments/appointmentPayments.ts`: create rooms and queue appointment-requested emails after paid verification.
- Modify `src/shared/lib/notifications/types.ts`, `src/shared/lib/notifications/index.ts`, and `src/shared/lib/notifications/templates.tsx`: allow role-specific video URLs when appropriate.
- Modify `src/features/doctor/lib/doctorPortal.ts`: expose video access data in doctor consultation details.
- Create `app/api/patient/appointments/[appointmentId]/video/route.ts` and `app/api/patient/appointments/[appointmentId]/video/token/route.ts`: patient access-state and token endpoints.
- Create `app/api/doctor/appointments/[appointmentId]/video/route.ts` and `app/api/doctor/appointments/[appointmentId]/video/token/route.ts`: doctor access-state and token endpoints.
- Create `app/patient/consultations/[appointmentId]/video/page.tsx` and `app/doctor/consultations/[appointmentId]/video/page.tsx`: authenticated video pages.
- Create `src/shared/components/video/ConsultationVideoPage.tsx`, `src/shared/components/video/TwilioVideoRoom.tsx`, and `src/shared/components/video/ConsultationVideoPage.module.css`: reusable call UI and media controls.
- Modify `src/features/patient/components/PatientConsultationPage.tsx` and CSS: patient join action and blocked-state copy.
- Modify `src/features/doctor/components/DoctorConsultationDetailPage.tsx` and CSS: doctor join action.
- Modify `package.json` and `package-lock.json`: add `twilio` and `twilio-video`.

## Task 1: Domain Tests And Video Consultation Core

**Files:**
- Create: `src/shared/lib/videoConsultations.test.ts`
- Create: `src/shared/lib/videoConsultations.ts`

- [ ] **Step 1: Write failing tests for pure video rules**

Add tests that import `buildAppointmentVideoRoomName`, `getAppointmentVideoJoinPath`, `getVideoAccessStateForAppointment`, `getVideoTokenTtlSeconds`, `isAppointmentVideoJoinable`, and `assertTwilioVideoConfiguration`.

Cover:

- Room name is `shehealy-appt-${appointmentId}`.
- Patient join path is `/patient/consultations/${appointmentId}/video`.
- Doctor join path is `/doctor/consultations/${appointmentId}/video`.
- `video + requested` and `video + confirmed` are joinable.
- `completed` is joinable only until 15 minutes after `ends_at`.
- `payment_pending`, `payment_failed`, `payment_expired`, `cancelled`, `no_show`, and non-video modes are blocked with specific reason codes.
- TTL is at least 30 minutes, includes remaining appointment time plus 30 minutes, and caps at 86400 seconds.
- Missing Twilio env vars throw a configuration error.

- [ ] **Step 2: Run tests to verify RED**

Run: `npm test src/shared/lib/videoConsultations.test.ts`

Expected: FAIL because `src/shared/lib/videoConsultations.ts` does not exist or exported functions are missing.

- [ ] **Step 3: Implement pure core and Twilio seams**

Create exported types:

- `AppointmentVideoRole = 'patient' | 'doctor'`
- `AppointmentVideoBlockedReason`
- `AppointmentVideoAccessState`
- `AppointmentVideoRoomRecord`
- `VideoConsultationAppointment`

Implement pure functions first, then add server functions:

- `buildAppointmentVideoRoomName`
- `getAppointmentVideoJoinPath`
- `isAppointmentVideoJoinable`
- `getVideoAccessStateForAppointment`
- `getVideoTokenTtlSeconds`
- `assertTwilioVideoConfiguration`
- `ensureAppointmentVideoRoom`
- `createAppointmentVideoToken`

Use dynamic `import('twilio')` inside server-only functions so tests can import pure helpers without credentials.

- [ ] **Step 4: Run tests to verify GREEN**

Run: `npm test src/shared/lib/videoConsultations.test.ts`

Expected: PASS.

## Task 2: Database Migration And Dependencies

**Files:**
- Create: `supabase/migrations/20260430153000_add_appointment_video_rooms.sql`
- Modify: `package.json`
- Modify: `package-lock.json`

- [ ] **Step 1: Add SQL migration**

Create `appointment_video_rooms` with the columns, constraints, indexes, grants, RLS select policies, and `set_updated_at` trigger from the spec.

- [ ] **Step 2: Install Twilio packages**

Run: `npm install twilio twilio-video`

Expected: `package.json` and `package-lock.json` include both dependencies.

- [ ] **Step 3: Run typecheck after dependency install**

Run: `npm run typecheck`

Expected: It may still fail while implementation is incomplete; dependency resolution errors should be gone.

## Task 3: Appointment And Payment Lifecycle

**Files:**
- Modify: `src/shared/lib/appointments.ts`
- Modify: `src/shared/lib/payments/appointmentPayments.ts`
- Modify: `src/shared/lib/notifications/index.ts`
- Modify: `src/shared/lib/notifications/types.ts`
- Modify: `src/shared/lib/notifications/templates.tsx`

- [ ] **Step 1: Write failing lifecycle tests where practical**

Extend `videoConsultations.test.ts` with pure tests for `shouldAttemptVideoRoomCreationForAppointment` and `getConsultationUrlForAppointmentEmail`.

Run: `npm test src/shared/lib/videoConsultations.test.ts`

Expected: FAIL until helpers exist.

- [ ] **Step 2: Implement helper functions**

Add:

- `shouldAttemptVideoRoomCreationForAppointment(appointment)`
- `getConsultationUrlPathForAppointment({ appointmentId, mode, status, role })`

- [ ] **Step 3: Wire free appointment room creation**

In `createAppointment`, after `createdAppointment` exists and before appointment-requested notifications, call `ensureAppointmentVideoRoom(createdAppointment.id)` only when the helper says to attempt. Catch and log errors without rolling back booking.

- [ ] **Step 4: Wire paid verification room creation and emails**

In `verifyAppointmentCheckoutPayment`, after the appointment status updates to `requested`, load the appointment and call `ensureAppointmentVideoRoom` if eligible. Queue patient and doctor appointment-requested notifications after verification with idempotency keys that remain appointment-scoped.

- [ ] **Step 5: Make email URLs video-aware**

Update notification queue functions to choose `/video` paths for eligible video appointment statuses, while preserving detail-page paths for `payment_pending`.

- [ ] **Step 6: Run targeted tests**

Run: `npm test src/shared/lib/videoConsultations.test.ts`

Expected: PASS.

## Task 4: API Routes

**Files:**
- Create: `app/api/patient/appointments/[appointmentId]/video/route.ts`
- Create: `app/api/patient/appointments/[appointmentId]/video/token/route.ts`
- Create: `app/api/doctor/appointments/[appointmentId]/video/route.ts`
- Create: `app/api/doctor/appointments/[appointmentId]/video/token/route.ts`

- [ ] **Step 1: Add patient access and token routes**

Use `requireAuthenticatedUserFromRequest`, call `getAppointmentVideoAccessForUser`, and return JSON access state. Token route calls `createAppointmentVideoToken({ role: 'patient' })`.

- [ ] **Step 2: Add doctor access and token routes**

Use `requireAuthenticatedDoctorFromRequest`, call `getAppointmentVideoAccessForUser`, and return JSON access state. Token route calls `createAppointmentVideoToken({ role: 'doctor' })`.

- [ ] **Step 3: Run typecheck checkpoint**

Run: `npm run typecheck`

Expected: API route types compile or reveal route-specific type issues to fix immediately.

## Task 5: Server Data Shape And Portal Join Actions

**Files:**
- Modify: `src/shared/lib/appointments.ts`
- Modify: `src/features/doctor/lib/doctorPortal.ts`
- Modify: `src/features/patient/components/PatientConsultationPage.tsx`
- Modify: `src/features/patient/components/PatientConsultationPage.module.css`
- Modify: `src/features/doctor/components/DoctorConsultationDetailPage.tsx`
- Modify: `src/features/doctor/components/DoctorConsultationDetailPage.module.css`

- [ ] **Step 1: Add video access to detail payloads**

Add `video_access` to patient `AppointmentDetail` and doctor `DoctorConsultationDetail`.

- [ ] **Step 2: Render patient join action**

Show a `Join video consultation` link when `video_access.join_path` is present and joinable. Show blocked copy when unavailable due to payment or appointment status.

- [ ] **Step 3: Render doctor join action**

Show a `Join video consultation` link in doctor appointment detail when joinable. Show subdued blocked copy for non-joinable video appointments.

- [ ] **Step 4: Run typecheck checkpoint**

Run: `npm run typecheck`

Expected: detail payload and React component types compile.

## Task 6: Video Pages And Client Room UI

**Files:**
- Create: `app/patient/consultations/[appointmentId]/video/page.tsx`
- Create: `app/doctor/consultations/[appointmentId]/video/page.tsx`
- Create: `src/shared/components/video/ConsultationVideoPage.tsx`
- Create: `src/shared/components/video/TwilioVideoRoom.tsx`
- Create: `src/shared/components/video/ConsultationVideoPage.module.css`

- [ ] **Step 1: Add authenticated route pages**

Patient page uses `requirePatientPageSession` and `getAppointmentById`. Doctor page uses `requireDoctorPageSession` and `getDoctorConsultationDetail`.

- [ ] **Step 2: Add shared page shell**

Render appointment title, status message, back link, role-specific token endpoint, and blocked states.

- [ ] **Step 3: Add Twilio client component**

Dynamically import `twilio-video`, request token only after user presses Join, connect by room name, attach/detach local and remote tracks, provide mute/camera/leave controls, and clean up on unmount.

- [ ] **Step 4: Add responsive CSS**

Use stable grid dimensions, restrained portal styling, clear controls, and no nested card-heavy layout.

- [ ] **Step 5: Run typecheck checkpoint**

Run: `npm run typecheck`

Expected: video pages and components compile.

## Task 7: Final Verification

**Files:**
- All changed files

- [ ] **Step 1: Run targeted tests**

Run: `npm test src/shared/lib/videoConsultations.test.ts`

Expected: PASS.

- [ ] **Step 2: Run full test suite**

Run: `npm test`

Expected: PASS, or document unrelated pre-existing failures with exact output.

- [ ] **Step 3: Run typecheck**

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 4: Inspect git diff**

Run: `git diff --stat` and `git diff --check`

Expected: no whitespace errors; changed files match the spec.
