# Twilio Video Consultations Design

## Goal

Add doctor-patient video consultations to SheHealy using Twilio Programmable Video. Video access should be created from the appointment lifecycle, visible from both patient and doctor portals, and included in appointment emails when the appointment is eligible for video access.

## Scope

- Support video-mode appointments only.
- Create an appointment-owned Twilio Video room for every eligible video appointment.
- Enable video room access immediately for free video appointments.
- Enable video room access for paid video appointments only after Razorpay payment verification moves the appointment out of `payment_pending`.
- Add authenticated video pages for patients and doctors.
- Add role-scoped Twilio token endpoints.
- Update patient and doctor appointment detail pages with video join actions.
- Update appointment emails so video-eligible consultations point users toward the video experience.
- Keep recording out of scope for this version.

## Out Of Scope

- Recording, transcription, saved media, and post-call media review.
- Admin video-room diagnostics beyond stored room metadata.
- Twilio webhook ingestion for participant lifecycle events.
- Public or unauthenticated video links.
- Group sessions beyond the appointment patient and assigned doctor.

## Twilio Model

Twilio Video uses three app components: an access-token server, a video room, and a frontend SDK. The SheHealy backend will own room creation and token generation, while the browser will use `twilio-video` to connect and render media.

References:

- Twilio app components: https://www.twilio.com/docs/video/video-app-components
- Twilio access tokens: https://www.twilio.com/docs/video/tutorials/user-identity-access-tokens
- Twilio rooms API: https://www.twilio.com/docs/video/api/rooms-resource
- Twilio JavaScript SDK: https://www.twilio.com/docs/video/javascript
- Twilio standalone product update: https://www.twilio.com/en-us/changelog/-twilio-video-will-remain-a-standalone-product

## Data Model

Add `public.appointment_video_rooms`:

- `id uuid primary key default gen_random_uuid()`
- `appointment_id uuid not null unique references public.appointments (id) on delete cascade`
- `patient_user_id uuid not null references auth.users (id) on delete cascade`
- `doctor_user_id uuid not null references auth.users (id) on delete cascade`
- `provider text not null default 'twilio'`
- `room_name text not null unique`
- `room_sid text unique`
- `room_status text not null default 'pending'`
- `created_for_status text not null`
- `last_error text`
- `created_at timestamptz not null default timezone('utc', now())`
- `updated_at timestamptz not null default timezone('utc', now())`

Room status values will be app-owned values: `pending`, `created`, `failed`, and `closed`. Twilio room status may be stored in metadata later if webhooks are added, but this version does not need webhook-backed status sync.

Indexes:

- Unique index on `appointment_id`
- Unique index on `room_name`
- Index on `(patient_user_id, created_at desc)`
- Index on `(doctor_user_id, created_at desc)`

RLS:

- Patients can select rows where `auth.uid() = patient_user_id`.
- Doctors can select rows where `auth.uid() = doctor_user_id`.
- Service role can insert and update.
- No authenticated insert/update/delete policies.

## Backend Architecture

Add `src/shared/lib/videoConsultations.ts` as the core domain module.

Core functions:

- `isAppointmentVideoEligible(appointment)`: true when mode is `video` and status is `requested`, `confirmed`, or `completed` within 15 minutes after `ends_at`.
- `getVideoAccessState({ appointment, role })`: returns whether video is available, blocked reason, and role-specific join URL.
- `buildAppointmentVideoRoomName(appointmentId)`: returns a deterministic room name such as `shehealy-appt-${appointmentId}`.
- `ensureAppointmentVideoRoom(appointmentId)`: loads the appointment, validates eligibility, returns an existing room row or creates the Twilio room and stores metadata.
- `createAppointmentVideoToken({ appointmentId, userId, role })`: verifies patient/doctor ownership, ensures a room exists, and returns a Twilio JWT scoped to that room.

The Twilio module will read server-only env vars:

- `TWILIO_ACCOUNT_SID`
- `TWILIO_API_KEY_SID`
- `TWILIO_API_KEY_SECRET`

The browser must never receive Twilio API credentials, only short-lived Twilio Video Access Tokens.

## Appointment Lifecycle

Free video appointments:

- `createAppointment` inserts the appointment as `requested`.
- After the appointment exists, the backend attempts `ensureAppointmentVideoRoom`.
- Patient and doctor appointment requested emails can link directly to the video page.

Paid video appointments:

- `createAppointment` inserts the appointment as `payment_pending`.
- No video room is created during the payment hold.
- Booking/payment pending UI and email continue linking to the appointment detail page.
- `verifyAppointmentCheckoutPayment` updates the appointment to `requested`.
- After payment verification succeeds, the backend attempts `ensureAppointmentVideoRoom`.
- Payment verification queues patient and doctor appointment-requested emails if the current paid booking flow has not already queued them.
- Subsequent portal views and emails can link directly to the video page.

Status changes:

- `requested` and `confirmed` allow joining.
- `completed` allows token creation only until 15 minutes after `ends_at` so accidental reloads can reconnect without reopening old consultations.
- `payment_pending`, `payment_failed`, `payment_expired`, `cancelled`, and `no_show` block token creation and show clear UI messaging.

Room creation failure:

- Booking and payment verification must not roll back if Twilio is unavailable.
- Store `room_status = 'failed'` and `last_error`.
- The video page retries room creation through the token endpoint when an eligible participant opens it.
- Logs should include appointment ID and provider status, not patient clinical notes.

## API Routes

Add patient route:

- `GET /api/patient/appointments/[appointmentId]/video`
- Auth: existing patient bearer auth.
- Behavior: verifies appointment ownership, returns video access state and room metadata when available.

- `POST /api/patient/appointments/[appointmentId]/video/token`
- Auth: existing patient bearer auth.
- Behavior: verifies appointment ownership, creates/ensures the room if eligible, returns `{ token, room_name, expires_at }`.

Add doctor route:

- `GET /api/doctor/appointments/[appointmentId]/video`
- Auth: existing doctor bearer auth.
- Behavior: verifies assigned doctor ownership, returns video access state and room metadata when available.

- `POST /api/doctor/appointments/[appointmentId]/video/token`
- Auth: existing doctor bearer auth.
- Behavior: verifies assigned doctor ownership, creates/ensures the room if eligible, returns `{ token, room_name, expires_at }`.

Token identity should include role and user ID, for example `patient:${userId}` or `doctor:${userId}`. The token grant must be limited to the appointment room name. Token TTL should cover the remaining appointment window plus 30 minutes of reconnect tolerance, and must never exceed Twilio's 24-hour maximum.

## Frontend Pages

Add patient page:

- `app/patient/consultations/[appointmentId]/video/page.tsx`
- Requires patient page session.
- Loads the same appointment context and renders the video experience.

Add doctor page:

- `app/doctor/consultations/[appointmentId]/video/page.tsx`
- Requires doctor page session.
- Loads the same doctor consultation context and renders the video experience.

Add reusable component:

- `src/shared/components/video/TwilioVideoRoom.tsx`

Expected states:

- Loading access state
- Video is not available for non-video appointment
- Payment pending
- Payment failed or expired
- Appointment cancelled
- Appointment missed
- Browser unsupported
- Camera or microphone permission denied
- Connecting
- Connected
- Waiting for the other participant
- Call ended
- Provider configuration error

Expected controls:

- Join call
- Leave call
- Mute/unmute microphone
- Start/stop camera
- Camera/mic permission retry

The component will dynamically import `twilio-video` on the client, attach local and remote tracks to stable containers, and disconnect/stop local tracks on leave or unmount.

## Portal Integration

Patient appointment detail:

- Show a “Join video consultation” action when the appointment mode is `video`.
- Enable it only when the video access state is joinable.
- For paid pending appointments, show a payment-pending explanation instead of an enabled video action.
- Keep cancellation and doctor profile actions unchanged.

Doctor appointment detail:

- Show a “Join video consultation” action in the header or status action area for video appointments.
- Enable it for `requested` and `confirmed` appointments.
- Keep clinical notes and status actions unchanged.

## Email Integration

Appointment emails will use the role-specific consultation URL based on video eligibility.

Patient emails:

- Free video appointment requested: link to `/patient/consultations/[appointmentId]/video`.
- Paid appointment before verification: link to `/patient/consultations/[appointmentId]`.
- Paid appointment after verification: send or reuse the appointment-requested email with `/patient/consultations/[appointmentId]/video`.
- Status/reminder emails for eligible video appointments: link to `/patient/consultations/[appointmentId]/video`.

Doctor emails:

- Free video appointment requested: link to `/doctor/consultations/[appointmentId]/video`.
- Paid appointment before verification: link to `/doctor/consultations/[appointmentId]`.
- Paid appointment after verification: send or reuse the doctor appointment-requested email with `/doctor/consultations/[appointmentId]/video`.
- Status/reminder emails for eligible video appointments: link to `/doctor/consultations/[appointmentId]/video`.

Email copy should continue saying “Open consultation” or “View consultation” rather than exposing raw Twilio wording.

## Error Handling And Security

- Twilio credentials are server-only.
- Twilio tokens are generated only after SheHealy auth and appointment ownership checks.
- Tokens are scoped to one room.
- Raw Twilio room links are never emailed or rendered.
- Room creation errors are logged and surfaced as a retryable provider issue.
- Non-eligible statuses return a non-joinable access state, not a token.
- Patient and doctor endpoints must not allow cross-role or cross-appointment token issuance.
- No recording is enabled in room creation.

## Testing

Unit tests:

- Video eligibility by appointment mode and status.
- Paid-vs-free room creation trigger rules.
- Room name generation.
- Token identity and TTL input shaping.
- Access-state messages for blocked statuses.
- Missing Twilio configuration handling.

Integration-style tests with local seams:

- Free appointment creation attempts room creation after insert.
- Paid appointment creation does not attempt room creation before payment.
- Payment verification attempts room creation after status update.
- Patient token route rejects non-owner appointments.
- Doctor token route rejects non-assigned appointments.

Verification:

- `npm test src/**/*.test.ts` or targeted tests during development.
- `npm run typecheck`.
- Manual browser check for patient and doctor video pages with Twilio env vars configured.
- Manual browser check without Twilio env vars to confirm the configuration error state is clear.

## Rollout Notes

- Add `twilio` and `twilio-video` dependencies.
- Add Twilio env vars to deployment secrets before enabling the feature.
- Deploy the database migration before code that writes `appointment_video_rooms`.
- Existing appointments will not receive rooms until a video-eligible participant opens the video page or an explicit backfill is added later.
