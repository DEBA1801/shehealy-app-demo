# Discount Coupons For Patient Appointment Booking

## Summary

Add admin-managed discount coupons that patients can apply before booking a paid appointment. Coupons reduce the payable amount shown in the booking flow and the amount sent to Razorpay. Admins can create new coupon codes and retire existing ones. Coupons are reusable across many patients until they expire or hit a global redemption limit, but each patient may successfully redeem a given coupon only once.

## Goals

- Let patients apply a coupon code before booking a paid appointment.
- Support both percentage and flat discount coupons.
- Keep appointment pricing, payment amount, and admin reporting aligned on the final discounted total.
- Let admins create and retire coupon codes without changing historical bookings.
- Enforce coupon expiry, optional global usage limits, and one successful redemption per patient.

## Non-Goals

- Doctor-specific coupon targeting in v1.
- Multiple coupons on a single booking.
- Coupons for free appointments.
- Automatic campaign assignment or patient-specific coupon issuance.
- Refund-specific coupon handling beyond preserving historical snapshots.

## Product Decisions

- Integration approach: coupon-first booking integration.
- Coupon scope: all paid appointments by default.
- Discount types: percentage and flat amount.
- Coupon lifecycle: admin can create and retire codes.
- Shared usage: reusable by many patients until expired or global limit is reached.
- Per-patient rule: one successful redemption per patient per coupon.
- Redemption counting rule: only count a coupon after successful payment verification for paid bookings.

## Current System Context

- Patients currently book through `src/features/patient/components/DoctorBookingCard.tsx`.
- The booking API is `app/api/patient/appointments/route.ts`.
- Paid bookings are created through `createAppointment` in `src/shared/lib/appointments.ts`.
- Razorpay orders are created through `createAppointmentPayment` in `src/shared/lib/payments/appointmentPayments.ts`.
- Appointments already snapshot doctor fee data and paid bookings already enter a `payment_pending` flow.

## Proposed Architecture

The coupon system will be centered on three layers:

1. Coupon definitions
   Stored in a dedicated table for admin-managed codes and lifecycle state.
2. Coupon validation and pricing
   Server-side logic computes discount eligibility and the final payable amount during preview and again during booking.
3. Coupon redemption snapshots
   Successful redemptions are written to a separate table and booking/payment records snapshot the applied pricing so history remains accurate after a coupon is retired.

## Data Model

### `public.discount_coupons`

Purpose: store admin-managed coupon definitions.

Suggested fields:

- `id uuid primary key`
- `code text not null`
- `normalized_code text not null unique`
- `status text not null`
  Allowed values: `active`, `retired`
- `discount_type text not null`
  Allowed values: `percentage`, `flat`
- `discount_value numeric not null`
- `currency text null`
  Required for flat coupons, nullable for percentage coupons
- `expires_at timestamptz null`
- `max_redemptions integer null`
- `created_by_admin_user_id uuid null`
- `retired_by_admin_user_id uuid null`
- `retired_at timestamptz null`
- `notes text null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

Rules:

- `normalized_code` stores the uppercase trimmed version used for lookup and uniqueness.
- `discount_value` must be greater than zero.
- Percentage coupons must have a value between `0` and `100`.
- Flat coupons should carry a currency and currently only need to support the booking currency already used by appointments, expected to be INR in the existing flow.

### `public.discount_coupon_redemptions`

Purpose: store each successful redemption and enforce per-patient and global limits.

Suggested fields:

- `id uuid primary key`
- `coupon_id uuid not null references public.discount_coupons (id) on delete restrict`
- `patient_user_id uuid not null references auth.users (id) on delete cascade`
- `appointment_id uuid not null references public.appointments (id) on delete cascade`
- `coupon_code text not null`
- `discount_type text not null`
- `discount_value numeric not null`
- `base_amount numeric not null`
- `discount_amount numeric not null`
- `final_amount numeric not null`
- `currency text not null`
- `redeemed_at timestamptz not null default now()`

Indexes and constraints:

- unique index on `(coupon_id, patient_user_id)` to enforce one successful redemption per patient
- unique index on `(appointment_id)` so one appointment cannot create multiple redemption rows
- index on `(coupon_id, redeemed_at desc)` for usage reporting

### Appointment snapshot fields

Purpose: keep the booking record consistent with the amount actually charged.

Suggested additions to `public.appointments`:

- `base_price_amount numeric null`
- `discount_coupon_id uuid null references public.discount_coupons (id) on delete set null`
- `discount_coupon_code text null`
- `discount_type text null`
- `discount_value numeric null`
- `discount_amount numeric null`
- `final_price_amount numeric null`

Notes:

- `base_price_amount` stores the doctor fee snapshot before discount.
- `discount_amount` stores the coupon reduction applied to this appointment.
- `final_price_amount` stores the post-discount payable total.
- Existing `price_amount` should also be written as the final payable amount for backward compatibility with current reads until the rest of the codebase is migrated to `final_price_amount`.

### Payment snapshot fields

Suggested additions to `public.appointment_payments`:

- `discount_coupon_id uuid null references public.discount_coupons (id) on delete set null`
- `discount_coupon_code text null`
- `base_amount_subunits integer null`
- `discount_amount_subunits integer null`

These fields make payment audits and webhook debugging easier even if appointment data later changes shape.

## Patient Booking Flow

### Booking UI

Update `DoctorBookingCard.tsx` so that after the patient selects a slot they can:

- enter a coupon code
- apply the coupon
- remove the coupon
- see pricing feedback before the booking button

The booking card should show:

- consultation fee
- discount
- final total
- coupon status message

The apply flow should show:

- valid coupon with discount summary
- invalid coupon with a precise reason
- reset state after the patient removes the code or changes to a state where the coupon no longer applies

For free appointments:

- hide or disable coupon entry
- show a brief message that coupons apply only to paid consultations

### Coupon preview API

Add a patient API endpoint dedicated to coupon validation for the booking surface.

Suggested shape:

- `POST /api/patient/appointments/coupon-preview`

Request:

- `doctor_user_id`
- `slot_id`
- `coupon_code`

Response:

- base fee
- coupon summary if valid
- discount amount
- final total
- machine-readable validation status or error code

This endpoint improves UX, but it is only advisory. The final booking request must revalidate the coupon.

### Appointment creation API

Extend `POST /api/patient/appointments` request handling to optionally accept:

- `coupon_code`

Server flow:

1. Load slot and doctor pricing as today.
2. If there is no coupon code, proceed with existing pricing rules.
3. If a coupon code is present, normalize and validate it.
4. Compute base amount, discount amount, and final amount.
5. Create the appointment with pricing snapshot fields.
6. For paid appointments, create the Razorpay order using the final discounted amount.
7. Do not create a redemption row yet.

If coupon validation fails at booking time:

- return a structured error
- do not create a discounted appointment
- do not create a payment order

### Payment verification

When Razorpay payment verification succeeds:

- create the coupon redemption row if a coupon was applied
- rely on uniqueness constraints to prevent duplicate redemption writes

If payment is abandoned, expires, or fails:

- do not count the coupon as redeemed
- keep the coupon available for future valid use

## Coupon Validation Rules

Validation is always server-side and uses normalized uppercase codes.

A coupon is invalid if:

- it does not exist
- it is retired
- it is expired
- its global usage count has reached `max_redemptions`
- the current patient already has a successful redemption for that coupon
- it is used for a free appointment
- it is a flat coupon with a currency mismatch

Calculation rules:

- percentage discount: `base_amount * percentage / 100`
- flat discount: fixed amount in booking currency
- final payable amount: `max(base_amount - discount_amount, 0)`

Recommended rule:

- if a discount reduces the payable amount to `0`, skip Razorpay and move the appointment into the non-payment booking path while still recording a successful coupon redemption

This keeps zero-total bookings consistent and avoids creating meaningless payment orders.

## Admin Management Flow

Add a dedicated coupon management page at `/admin/coupons`.

### Admin list view

Show:

- coupon code
- status
- discount type and value
- expiry
- redemption count
- usage limit
- created at

Helpful derived statuses:

- `active`
- `expired`
- `retired`
- `limit reached`

### Admin create flow

Form fields:

- code
- discount type
- discount value
- currency for flat discounts
- expiry date and time optional
- max redemptions optional
- active on create
- internal notes optional

Validation:

- code uniqueness is checked against normalized code
- percentage range is enforced
- flat amount must be positive
- optional max redemptions must be positive if provided

### Admin retire flow

Admins can retire any existing coupon.

Retiring a coupon:

- blocks new validations immediately
- does not change historical appointments
- does not delete redemption history

V1 supports create and retire only. Reactivation is out of scope for this version.

## Error Handling

Patient-facing errors should be specific and safe to act on. Suggested messages:

- `Coupon code not found.`
- `This coupon has expired.`
- `This coupon is no longer active.`
- `This coupon has reached its usage limit.`
- `You have already used this coupon.`
- `Coupons apply only to paid consultations.`
- `This coupon is no longer available. Please review the updated total and try again.`

System behavior:

- preview and booking both validate coupons independently
- booking revalidation is authoritative
- if payment setup fails after appointment creation, existing cleanup should still release the slot and no redemption row should be written
- if redemption creation encounters a uniqueness conflict because of retries, treat it as idempotent success after verifying the existing row

## Reporting And Display

Patient display:

- booking card shows fee, discount, and final total before submission
- consultation detail can later show that a coupon was applied

Admin display:

- coupon list shows usage counts and status
- appointment or case views can later show applied coupon snapshots using appointment fields without joining live coupon state

## Security And Access

- Patient coupon preview and booking endpoints require the same authenticated patient access used by the booking flow today.
- Admin coupon create and retire endpoints should use the existing admin auth pattern.
- Coupon validation must never trust client-computed totals.
- Use database constraints to backstop per-patient uniqueness and prevent double redemption on retries or concurrent verification events.

## Testing Strategy

Add tests for:

- percentage discount calculation
- flat discount calculation
- discount clamping at zero
- expired coupon rejection
- retired coupon rejection
- global usage cap rejection
- per-patient successful redemption rejection
- booking-time revalidation after a previously valid preview
- Razorpay order creation using the discounted total
- redemption row creation only after successful payment verification
- zero-total bookings if that path is implemented
- normalized code uniqueness on admin create

Likely test locations:

- `src/shared/lib/appointments` for booking-time validation and pricing
- `src/shared/lib/payments/appointmentPayments` for redemption write timing and amount handling
- admin coupon service files once introduced

## Implementation Notes

Recommended order:

1. Add migration for coupon tables and appointment or payment snapshot fields.
2. Add shared coupon pricing and validation helpers with unit tests first.
3. Add coupon preview API.
4. Extend booking API and appointment creation to accept coupon codes and write pricing snapshots.
5. Extend payment creation and verification to use final totals and record redemptions.
6. Update patient booking UI.
7. Add admin coupon management UI and endpoints.

## Open Decisions Resolved In This Spec

- Coupons are global to all paid appointments in v1.
- Coupons support both percentage and flat discounts.
- Coupons are reusable by many patients until expiry or global usage limits stop them.
- Each patient can successfully redeem a given coupon only once.
- Admins can create and retire coupon codes.
- The architecture uses coupon-first booking integration rather than payment-only discounting.
