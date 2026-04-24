# Discount Coupons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add admin-managed discount coupons that patients can apply before booking a paid appointment, with accurate discounted checkout totals, one successful redemption per patient, and admin create and retire controls.

**Architecture:** Introduce a shared coupon domain module that owns code normalization, validation, and discount math. Wire that module into patient booking preview, appointment creation, Razorpay payment verification, and a new admin coupons surface backed by dedicated coupon and redemption tables.

**Tech Stack:** Next.js App Router, TypeScript, Supabase/Postgres migrations, node:test, Razorpay checkout flow

---

## File Map

### Create

- `supabase/migrations/20260423143000_add_discount_coupons_and_booking_snapshots.sql`
- `src/shared/lib/discountCoupons.ts`
- `src/shared/lib/discountCoupons.test.ts`
- `app/api/patient/appointments/coupon-preview/route.ts`
- `src/features/admin/lib/adminCoupons.ts`
- `src/features/admin/lib/adminCouponsData.ts`
- `src/features/admin/lib/adminCoupons.test.ts`
- `app/api/admin/coupons/route.ts`
- `app/admin/coupons/page.tsx`
- `src/features/admin/components/AdminCouponsPage.tsx`

### Modify

- `src/shared/lib/appointments.ts`
- `src/shared/lib/payments/appointmentPayments.ts`
- `app/api/patient/appointments/route.ts`
- `src/features/patient/components/DoctorBookingCard.tsx`
- `src/features/admin/lib/adminNav.ts`
- `src/features/admin/components/AdminShell.tsx`

### Test

- `src/shared/lib/discountCoupons.test.ts`
- `src/features/admin/lib/adminCoupons.test.ts`

## Task 1: Build The Shared Coupon Domain Module

**Files:**
- Create: `src/shared/lib/discountCoupons.ts`
- Test: `src/shared/lib/discountCoupons.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calculateCouponPricing,
  normalizeCouponCode,
} from './discountCoupons.ts';

test('normalizeCouponCode trims and uppercases coupon input', () => {
  assert.equal(normalizeCouponCode('  save50 '), 'SAVE50');
});

test('calculateCouponPricing applies a percentage coupon', () => {
  assert.deepEqual(
    calculateCouponPricing({
      baseAmount: 1200,
      currency: 'INR',
      coupon: {
        id: 'coupon-1',
        code: 'SAVE10',
        normalizedCode: 'SAVE10',
        status: 'active',
        discountType: 'percentage',
        discountValue: 10,
        currency: null,
        expiresAt: null,
        maxRedemptions: null,
      },
    }),
    {
      baseAmount: 1200,
      discountAmount: 120,
      finalAmount: 1080,
      currency: 'INR',
    }
  );
});

test('calculateCouponPricing clamps flat coupons at zero', () => {
  assert.deepEqual(
    calculateCouponPricing({
      baseAmount: 500,
      currency: 'INR',
      coupon: {
        id: 'coupon-2',
        code: 'FLAT700',
        normalizedCode: 'FLAT700',
        status: 'active',
        discountType: 'flat',
        discountValue: 700,
        currency: 'INR',
        expiresAt: null,
        maxRedemptions: null,
      },
    }),
    {
      baseAmount: 500,
      discountAmount: 500,
      finalAmount: 0,
      currency: 'INR',
    }
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`

Expected: FAIL with `Cannot find module './discountCoupons.ts'` or missing export errors.

- [ ] **Step 3: Write minimal implementation**

```ts
export type DiscountCouponRecord = {
  id: string;
  code: string;
  normalizedCode: string;
  status: 'active' | 'retired';
  discountType: 'percentage' | 'flat';
  discountValue: number;
  currency: string | null;
  expiresAt: string | null;
  maxRedemptions: number | null;
};

export function normalizeCouponCode(value: string): string {
  return value.trim().toUpperCase();
}

export function calculateCouponPricing(params: {
  baseAmount: number;
  currency: string;
  coupon: DiscountCouponRecord;
}): {
  baseAmount: number;
  discountAmount: number;
  finalAmount: number;
  currency: string;
} {
  const baseAmount = Math.max(0, params.baseAmount);
  const normalizedCurrency = params.currency.trim().toUpperCase();

  const rawDiscount =
    params.coupon.discountType === 'percentage'
      ? (baseAmount * params.coupon.discountValue) / 100
      : params.coupon.discountValue;

  const discountAmount = Math.min(baseAmount, Math.max(0, rawDiscount));
  const finalAmount = Math.max(0, baseAmount - discountAmount);

  return {
    baseAmount,
    discountAmount,
    finalAmount,
    currency: normalizedCurrency,
  };
}
```

- [ ] **Step 4: Add validation helpers in the same module**

```ts
export type CouponValidationFailureCode =
  | 'not_found'
  | 'retired'
  | 'expired'
  | 'limit_reached'
  | 'already_redeemed'
  | 'free_appointment'
  | 'currency_mismatch';

export function validateCouponRecord(params: {
  coupon: DiscountCouponRecord | null;
  nowIso: string;
  currency: string;
  baseAmount: number;
  redemptionCount: number;
  alreadyRedeemed: boolean;
}):
  | { ok: true }
  | { ok: false; code: CouponValidationFailureCode } {
  const { coupon } = params;

  if (!coupon) {
    return { ok: false, code: 'not_found' };
  }

  if (params.baseAmount <= 0) {
    return { ok: false, code: 'free_appointment' };
  }

  if (coupon.status !== 'active') {
    return { ok: false, code: 'retired' };
  }

  if (coupon.expiresAt && coupon.expiresAt <= params.nowIso) {
    return { ok: false, code: 'expired' };
  }

  if (
    typeof coupon.maxRedemptions === 'number' &&
    params.redemptionCount >= coupon.maxRedemptions
  ) {
    return { ok: false, code: 'limit_reached' };
  }

  if (params.alreadyRedeemed) {
    return { ok: false, code: 'already_redeemed' };
  }

  if (
    coupon.discountType === 'flat' &&
    coupon.currency &&
    coupon.currency.trim().toUpperCase() !== params.currency.trim().toUpperCase()
  ) {
    return { ok: false, code: 'currency_mismatch' };
  }

  return { ok: true };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`

Expected: PASS for normalization and pricing tests.

- [ ] **Step 6: Commit**

```bash
git add src/shared/lib/discountCoupons.ts src/shared/lib/discountCoupons.test.ts
git commit -m "feat: add coupon pricing domain helpers"
```

## Task 2: Add Coupon Schema And Booking Snapshot Columns

**Files:**
- Create: `supabase/migrations/20260423143000_add_discount_coupons_and_booking_snapshots.sql`
- Modify: `src/shared/lib/appointments.ts`
- Modify: `src/shared/lib/payments/appointmentPayments.ts`

- [ ] **Step 1: Write the failing test for new appointment pricing fields**

Append to `src/shared/lib/discountCoupons.test.ts`:

```ts
import { amountToSubunits } from './payments/appointmentPayments.ts';

test('amountToSubunits converts discounted rupee totals to paise', () => {
  assert.equal(amountToSubunits(1080), 108000);
});
```

- [ ] **Step 2: Run test to verify current pricing assumptions still fail in downstream code**

Run: `npm run typecheck`

Expected: FAIL after you extend `AppointmentRecord` and `AppointmentPaymentSummary` types before all readers are updated.

- [ ] **Step 3: Add the migration**

```sql
create table if not exists public.discount_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  normalized_code text not null unique,
  status text not null check (status in ('active', 'retired')),
  discount_type text not null check (discount_type in ('percentage', 'flat')),
  discount_value numeric not null check (discount_value > 0),
  currency text,
  expires_at timestamptz,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  created_by_admin_user_id uuid references auth.users (id) on delete set null,
  retired_by_admin_user_id uuid references auth.users (id) on delete set null,
  retired_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (discount_type = 'percentage' and discount_value <= 100)
    or discount_type = 'flat'
  )
);

create table if not exists public.discount_coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.discount_coupons (id) on delete restrict,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  coupon_code text not null,
  discount_type text not null,
  discount_value numeric not null,
  base_amount numeric not null,
  discount_amount numeric not null,
  final_amount numeric not null,
  currency text not null,
  redeemed_at timestamptz not null default now()
);

create unique index if not exists discount_coupon_redemptions_coupon_patient_unique
  on public.discount_coupon_redemptions (coupon_id, patient_user_id);

create unique index if not exists discount_coupon_redemptions_appointment_unique
  on public.discount_coupon_redemptions (appointment_id);

alter table public.appointments
  add column if not exists base_price_amount numeric,
  add column if not exists discount_coupon_id uuid references public.discount_coupons (id) on delete set null,
  add column if not exists discount_coupon_code text,
  add column if not exists discount_type text,
  add column if not exists discount_value numeric,
  add column if not exists discount_amount numeric,
  add column if not exists final_price_amount numeric;

alter table public.appointment_payments
  add column if not exists discount_coupon_id uuid references public.discount_coupons (id) on delete set null,
  add column if not exists discount_coupon_code text,
  add column if not exists base_amount_subunits integer,
  add column if not exists discount_amount_subunits integer;
```

- [ ] **Step 4: Extend booking and payment types**

In `src/shared/lib/appointments.ts`:

```ts
export type AppointmentRecord = {
  id: string;
  patient_user_id: string;
  doctor_user_id: string;
  doctor_slug: string | null;
  doctor_name: string;
  doctor_photo_url: string | null;
  doctor_title: string;
  slot_id: string | null;
  consultation_mode: DoctorConsultationMode;
  price_amount: number | null;
  base_price_amount: number | null;
  discount_coupon_code: string | null;
  discount_amount: number | null;
  final_price_amount: number | null;
  currency: string | null;
  consultation_charge_type: ConsultationChargeType | null;
  starts_at: string;
  ends_at: string | null;
  status: AppointmentStatus;
  booking_notes: string | null;
  booked_at: string | null;
  created_at: string;
  updated_at: string;
};
```

In `src/shared/lib/payments/appointmentPayments.ts`:

```ts
export type AppointmentPaymentSummary = {
  provider: 'razorpay';
  status: AppointmentPaymentStatus;
  amount_subunits: number;
  base_amount_subunits: number | null;
  discount_amount_subunits: number | null;
  discount_coupon_code: string | null;
  currency: string;
  payment_source_label: string | null;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  expires_at: string;
  captured_at: string | null;
  failed_at: string | null;
  created_at: string;
  updated_at: string;
};
```

- [ ] **Step 5: Run tests and typecheck**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`
- `npm run typecheck`

Expected: PASS after the new fields are threaded through the raw row mappers.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20260423143000_add_discount_coupons_and_booking_snapshots.sql src/shared/lib/appointments.ts src/shared/lib/payments/appointmentPayments.ts src/shared/lib/discountCoupons.test.ts
git commit -m "feat: add coupon schema and booking snapshots"
```

## Task 3: Add Patient Coupon Preview Validation Endpoint

**Files:**
- Create: `app/api/patient/appointments/coupon-preview/route.ts`
- Modify: `src/shared/lib/discountCoupons.ts`
- Test: `src/shared/lib/discountCoupons.test.ts`

- [ ] **Step 1: Write the failing validation test**

Add to `src/shared/lib/discountCoupons.test.ts`:

```ts
import { couponFailureMessage } from './discountCoupons.ts';

test('couponFailureMessage maps already redeemed errors to patient copy', () => {
  assert.equal(couponFailureMessage('already_redeemed'), 'You have already used this coupon.');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`

Expected: FAIL with missing export `couponFailureMessage`.

- [ ] **Step 3: Add patient-safe coupon messaging and lookup entry point**

In `src/shared/lib/discountCoupons.ts`:

```ts
export function couponFailureMessage(code: CouponValidationFailureCode): string {
  switch (code) {
    case 'not_found':
      return 'Coupon code not found.';
    case 'retired':
      return 'This coupon is no longer active.';
    case 'expired':
      return 'This coupon has expired.';
    case 'limit_reached':
      return 'This coupon has reached its usage limit.';
    case 'already_redeemed':
      return 'You have already used this coupon.';
    case 'free_appointment':
      return 'Coupons apply only to paid consultations.';
    case 'currency_mismatch':
      return 'This coupon is not valid for this consultation.';
  }
}
```

In `app/api/patient/appointments/coupon-preview/route.ts`:

```ts
import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { previewAppointmentCoupon } from '@/src/shared/lib/discountCoupons';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';

export const POST = withRouteMonitoring(
  { routeKey: 'payment_verify', slowThresholdMs: 3000 },
  async (request: NextRequest) => {
    const user = await requireAuthenticatedUserFromRequest(request);
    const body = (await request.json()) as {
      doctor_user_id?: string;
      slot_id?: string;
      coupon_code?: string;
    };

    const preview = await previewAppointmentCoupon({
      patientUserId: user.id,
      doctorUserId: body.doctor_user_id?.trim() ?? '',
      slotId: body.slot_id?.trim() ?? '',
      couponCode: body.coupon_code?.trim() ?? '',
    });

    return NextResponse.json(preview, { status: preview.valid ? 200 : 400 });
  }
);
```

- [ ] **Step 4: Implement the shared preview service**

Add to `src/shared/lib/discountCoupons.ts`:

```ts
export type CouponPreviewResult =
  | {
      valid: true;
      couponId: string;
      couponCode: string;
      discountType: 'percentage' | 'flat';
      discountValue: number;
      baseAmount: number;
      discountAmount: number;
      finalAmount: number;
      currency: string;
    }
  | {
      valid: false;
      errorCode: CouponValidationFailureCode;
      error: string;
    };
```

Implement `previewAppointmentCoupon` to:
- load the slot and doctor fee
- load the coupon by normalized code
- count redemptions
- check patient redemption existence
- run `validateCouponRecord`
- return `calculateCouponPricing(...)`

- [ ] **Step 5: Run tests and typecheck**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`
- `npm run typecheck`

Expected: PASS with preview types and message helper compiled.

- [ ] **Step 6: Commit**

```bash
git add app/api/patient/appointments/coupon-preview/route.ts src/shared/lib/discountCoupons.ts src/shared/lib/discountCoupons.test.ts
git commit -m "feat: add patient coupon preview endpoint"
```

## Task 4: Apply Coupons During Appointment Creation

**Files:**
- Modify: `app/api/patient/appointments/route.ts`
- Modify: `src/shared/lib/appointments.ts`
- Modify: `src/shared/lib/discountCoupons.ts`
- Test: `src/shared/lib/discountCoupons.test.ts`

- [ ] **Step 1: Write the failing booking test**

Add to `src/shared/lib/discountCoupons.test.ts`:

```ts
import { applyCouponToBaseAmount } from './discountCoupons.ts';

test('applyCouponToBaseAmount returns final booking snapshot values', () => {
  assert.deepEqual(
    applyCouponToBaseAmount({
      baseAmount: 1000,
      currency: 'INR',
      coupon: {
        id: 'coupon-1',
        code: 'SAVE250',
        normalizedCode: 'SAVE250',
        status: 'active',
        discountType: 'flat',
        discountValue: 250,
        currency: 'INR',
        expiresAt: null,
        maxRedemptions: null,
      },
    }),
    {
      basePriceAmount: 1000,
      discountAmount: 250,
      finalPriceAmount: 750,
      priceAmount: 750,
    }
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`

Expected: FAIL with missing export `applyCouponToBaseAmount`.

- [ ] **Step 3: Extend the patient booking API request**

In `app/api/patient/appointments/route.ts`:

```ts
type CreateAppointmentRequestBody = {
  doctor_user_id?: unknown;
  slot_id?: unknown;
  booking_notes?: unknown;
  doctor_profile_path?: unknown;
  coupon_code?: unknown;
};
```

And pass it into `createAppointment`:

```ts
const booking = await createAppointment({
  userId: user.id,
  doctorUserId: body.doctor_user_id.trim(),
  slotId: body.slot_id.trim(),
  bookingNotes: typeof body.booking_notes === 'string' ? body.booking_notes : null,
  couponCode: typeof body.coupon_code === 'string' ? body.coupon_code : null,
  patientName: getPatientFullNameFromUser(user) ?? 'SheHealy patient',
  patientEmail: user.email ?? null,
  patientPhone: user.phone ?? null,
});
```

- [ ] **Step 4: Integrate coupon snapshots into `createAppointment`**

In `src/shared/lib/appointments.ts`:

```ts
const basePriceAmount = doctorProfile?.fee_amount ?? null;
const normalizedCurrency = doctorProfile?.fee_currency?.trim() || null;

const couponPreview =
  params.couponCode && basePriceAmount && basePriceAmount > 0
    ? await previewAppointmentCoupon({
        patientUserId: params.userId,
        doctorUserId: params.doctorUserId,
        slotId: params.slotId,
        couponCode: params.couponCode,
      })
    : null;

if (couponPreview && !couponPreview.valid) {
  throw new Error(couponPreview.error);
}

const finalPriceAmount = couponPreview?.valid
  ? couponPreview.finalAmount
  : (basePriceAmount ?? null);

const insertPayload = {
  slot_id: slot.id,
  doctor_user_id: slot.doctor_user_id,
  patient_user_id: params.userId,
  starts_at: slot.starts_at,
  ends_at: slot.ends_at,
  mode: slot.mode,
  base_price_amount: basePriceAmount,
  discount_coupon_id: couponPreview?.valid ? couponPreview.couponId : null,
  discount_coupon_code: couponPreview?.valid ? couponPreview.couponCode : null,
  discount_type: couponPreview?.valid ? couponPreview.discountType : null,
  discount_value: couponPreview?.valid ? couponPreview.discountValue : null,
  discount_amount: couponPreview?.valid ? couponPreview.discountAmount : null,
  final_price_amount: finalPriceAmount,
  price_amount: finalPriceAmount,
  currency: normalizedCurrency,
  consultation_charge_type: finalPriceAmount && finalPriceAmount > 0 ? 'paid' : 'free',
  status: finalPriceAmount && finalPriceAmount > 0 ? 'payment_pending' as const : 'requested' as const,
  booking_notes: params.bookingNotes?.trim() || null,
  booked_at: new Date().toISOString(),
  created_by_user_id: params.userId,
};
```

Add the zero-total success path immediately after appointment creation:

```ts
if (
  couponPreview?.valid &&
  finalPriceAmount === 0
) {
  await withTimeout(
    (async () =>
      supabaseServer.from('discount_coupon_redemptions').insert({
        coupon_id: couponPreview.couponId,
        patient_user_id: params.userId,
        appointment_id: createdAppointment.id,
        coupon_code: couponPreview.couponCode,
        discount_type: couponPreview.discountType,
        discount_value: couponPreview.discountValue,
        base_amount: couponPreview.baseAmount,
        discount_amount: couponPreview.discountAmount,
        final_amount: couponPreview.finalAmount,
        currency: couponPreview.currency,
      }))(),
    8000
  );

  await queueAppointmentRequestedNotification({
    appointmentId: createdAppointment.id,
    patientUserId: createdAppointment.patient_user_id,
    doctorName: createdAppointment.doctor_name,
    startsAt: createdAppointment.starts_at,
    consultationMode: createdAppointment.consultation_mode,
  });

  return {
    appointment: createdAppointment,
    payment: null,
  };
}
```

- [ ] **Step 5: Run tests and typecheck**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`
- `npm run typecheck`

Expected: PASS with coupon input accepted by the route and the appointment snapshot compiled.

- [ ] **Step 6: Commit**

```bash
git add app/api/patient/appointments/route.ts src/shared/lib/appointments.ts src/shared/lib/discountCoupons.ts src/shared/lib/discountCoupons.test.ts
git commit -m "feat: apply coupons during appointment creation"
```

## Task 5: Use Discounted Totals For Payments And Record Redemptions On Success

**Files:**
- Modify: `src/shared/lib/payments/appointmentPayments.ts`
- Modify: `app/api/patient/appointments/[appointmentId]/payment/verify/route.ts`
- Modify: `src/shared/lib/appointments.ts`
- Test: `src/shared/lib/discountCoupons.test.ts`

- [ ] **Step 1: Write the failing redemption test**

Add to `src/shared/lib/discountCoupons.test.ts`:

```ts
import { amountToSubunits } from './payments/appointmentPayments.ts';

test('amountToSubunits preserves discounted final totals used for checkout', () => {
  assert.equal(amountToSubunits(750), 75000);
});
```

- [ ] **Step 2: Run test to verify it fails only if payment amount wiring is wrong**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`
- `npm run typecheck`

Expected: PASS for the helper test, then use the type errors from the next code change to drive the payment updates.

- [ ] **Step 3: Pass booking snapshot amounts into Razorpay order creation**

In `src/shared/lib/payments/appointmentPayments.ts`:

```ts
export async function createAppointmentPayment(params: {
  appointmentId: string;
  patientUserId: string;
  doctorUserId: string;
  patientName: string;
  patientEmail: string | null;
  patientPhone: string | null;
  doctorName: string;
  amount: number;
  baseAmount?: number | null;
  discountAmount?: number | null;
  discountCouponId?: string | null;
  discountCouponCode?: string | null;
  currency: string | null;
}): Promise<AppointmentPaymentCheckout> {
  const amountSubunits = amountToSubunits(params.amount);
  const baseAmountSubunits =
    typeof params.baseAmount === 'number' ? amountToSubunits(params.baseAmount) : null;
  const discountAmountSubunits =
    typeof params.discountAmount === 'number'
      ? amountToSubunits(params.discountAmount)
      : null;

  await supabaseServer.from('appointment_payments').insert({
    appointment_id: params.appointmentId,
    patient_user_id: params.patientUserId,
    doctor_user_id: params.doctorUserId,
    provider: 'razorpay',
    status: 'order_created',
    amount_subunits: amountSubunits,
    base_amount_subunits: baseAmountSubunits,
    discount_amount_subunits: discountAmountSubunits,
    discount_coupon_id: params.discountCouponId ?? null,
    discount_coupon_code: params.discountCouponCode ?? null,
    currency,
    razorpay_order_id: order.id,
    receipt,
    order_payload: order,
    expires_at: expiresAt,
  });
```

- [ ] **Step 4: Record coupon redemptions only after successful verification**

Add to `verifyAppointmentCheckoutPayment`:

```ts
if (appointment.discount_coupon_id && appointment.discount_coupon_code) {
  const redemptionInsert = await withTimeout(
    (async () =>
      supabaseServer.from('discount_coupon_redemptions').insert({
        coupon_id: appointment.discount_coupon_id,
        patient_user_id: appointment.patient_user_id,
        appointment_id: appointment.id,
        coupon_code: appointment.discount_coupon_code,
        discount_type: appointment.discount_type,
        discount_value: appointment.discount_value,
        base_amount: appointment.base_price_amount ?? appointment.final_price_amount ?? 0,
        discount_amount: appointment.discount_amount ?? 0,
        final_amount: appointment.final_price_amount ?? appointment.price_amount ?? 0,
        currency: payment.currency,
      }))(),
    8000
  );

  if (redemptionInsert.error && redemptionInsert.error.code !== '23505') {
    throw new Error(redemptionInsert.error.message || 'Failed to record coupon redemption.');
  }
}
```

- [ ] **Step 5: Run tests and typecheck**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`
- `npm run typecheck`

Expected: PASS with payment creation using discounted totals and verification compiling with redemption inserts.

- [ ] **Step 6: Commit**

```bash
git add src/shared/lib/payments/appointmentPayments.ts app/api/patient/appointments/[appointmentId]/payment/verify/route.ts src/shared/lib/appointments.ts src/shared/lib/discountCoupons.test.ts
git commit -m "feat: record coupon redemptions after payment success"
```

## Task 6: Add Coupon UX To The Patient Booking Card

**Files:**
- Modify: `src/features/patient/components/DoctorBookingCard.tsx`
- Modify: `app/api/patient/appointments/route.ts`
- Modify: `app/api/patient/appointments/coupon-preview/route.ts`

- [ ] **Step 1: Write the failing UI state test as a pure helper assertion**

Add to `src/shared/lib/discountCoupons.test.ts`:

```ts
import { couponFailureMessage } from './discountCoupons.ts';

test('couponFailureMessage returns the free appointment message', () => {
  assert.equal(
    couponFailureMessage('free_appointment'),
    'Coupons apply only to paid consultations.'
  );
});
```

- [ ] **Step 2: Run test to verify it passes before the UI starts using the helper**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`

Expected: PASS, confirming the UI can reuse stable copy.

- [ ] **Step 3: Add coupon state and preview fetch in the booking card**

In `src/features/patient/components/DoctorBookingCard.tsx` add:

```tsx
const [couponCode, setCouponCode] = useState('');
const [couponApplying, setCouponApplying] = useState(false);
const [couponPreview, setCouponPreview] = useState<{
  valid: boolean;
  couponCode?: string;
  discountAmount?: number;
  finalAmount?: number;
  baseAmount?: number;
  error?: string;
} | null>(null);

async function handleApplyCoupon() {
  if (!selectedSlotId || !couponCode.trim()) {
    setError('Enter a coupon code after selecting a slot.');
    return;
  }

  setCouponApplying(true);

  try {
    const accessToken = await getClientAccessToken();
    if (!accessToken) {
      throw new Error('Your session is missing or expired.');
    }

    const response = await fetch('/api/patient/appointments/coupon-preview', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        doctor_user_id: doctor.userId,
        slot_id: selectedSlotId,
        coupon_code: couponCode.trim(),
      }),
    });

    const data = (await response.json()) as
      | { valid: true; baseAmount: number; discountAmount: number; finalAmount: number; couponCode: string }
      | { valid: false; error: string };

    setCouponPreview(data);
  } finally {
    setCouponApplying(false);
  }
}
```

- [ ] **Step 4: Render coupon controls and send `coupon_code` on booking**

Add this block before the booking button:

```tsx
{selectedGroup && isPaidConsultation ? (
  <div className={styles.notesField}>
    <span className={styles.notesLabel}>Discount coupon</span>
    <div className={styles.inlineActionRow}>
      <input
        className={styles.searchInput}
        type="text"
        value={couponCode}
        onChange={(event) => setCouponCode(event.target.value)}
        placeholder="Enter coupon code"
        disabled={submitting || couponApplying}
      />
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={() => void handleApplyCoupon()}
        disabled={!couponCode.trim() || couponApplying}
      >
        {couponApplying ? 'Applying...' : 'Apply'}
      </button>
    </div>
    {couponPreview?.valid ? (
      <p className={styles.helperText}>
        Fee {couponPreview.baseAmount} • Discount {couponPreview.discountAmount} • Total {couponPreview.finalAmount}
      </p>
    ) : couponPreview?.error ? (
      <p className={styles.helperText}>{couponPreview.error}</p>
    ) : null}
  </div>
) : null}
```

And include the code in the booking request:

```ts
body: JSON.stringify({
  doctor_user_id: doctor.userId,
  slot_id: selectedSlotId,
  booking_notes: bookingNotes.trim(),
  coupon_code: couponPreview?.valid ? couponPreview.couponCode : couponCode.trim(),
  doctor_profile_path: `/patient/doctors/${doctor.id}?slot=${encodeURIComponent(selectedSlotId)}`,
}),
```

- [ ] **Step 5: Run verification**

Run:
- `npm run typecheck`

Expected: PASS with booking card state, preview response handling, and booking request payload compiled.

Manual check:
- open a paid doctor booking card
- apply a valid coupon
- confirm fee, discount, and final total render before checkout

- [ ] **Step 6: Commit**

```bash
git add src/features/patient/components/DoctorBookingCard.tsx app/api/patient/appointments/route.ts app/api/patient/appointments/coupon-preview/route.ts
git commit -m "feat: add coupon UX to patient booking"
```

## Task 7: Add Admin Coupon Data Services And API

**Files:**
- Create: `src/features/admin/lib/adminCoupons.ts`
- Create: `src/features/admin/lib/adminCouponsData.ts`
- Create: `src/features/admin/lib/adminCoupons.test.ts`
- Create: `app/api/admin/coupons/route.ts`

- [ ] **Step 1: Write the failing admin parsing test**

Create `src/features/admin/lib/adminCoupons.test.ts`:

```ts
import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeAdminCouponCode } from './adminCoupons.ts';

test('normalizeAdminCouponCode uppercases and trims admin coupon input', () => {
  assert.equal(normalizeAdminCouponCode(' spring50 '), 'SPRING50');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`

Expected: FAIL with missing module `./adminCoupons.ts`.

- [ ] **Step 3: Implement admin coupon shapes and normalization**

In `src/features/admin/lib/adminCoupons.ts`:

```ts
export type AdminCouponStatus = 'active' | 'retired';
export type AdminCouponDiscountType = 'percentage' | 'flat';

export type AdminCouponListItem = {
  id: string;
  code: string;
  normalized_code: string;
  status: AdminCouponStatus;
  discount_type: AdminCouponDiscountType;
  discount_value: number;
  currency: string | null;
  expires_at: string | null;
  max_redemptions: number | null;
  redemption_count: number;
  created_at: string;
};

export function normalizeAdminCouponCode(value: string): string {
  return value.trim().toUpperCase();
}
```

- [ ] **Step 4: Add the admin coupons API**

In `app/api/admin/coupons/route.ts`:

```ts
import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  createAdminCoupon,
  listAdminCoupons,
  retireAdminCoupon,
} from '@/src/features/admin/lib/adminCouponsData';

export async function GET() {
  await requireAdminUserFromRequest(request);
  return NextResponse.json(await listAdminCoupons(), { status: 200 });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdminUserFromRequest(request);
  const body = (await request.json()) as {
    code?: string;
    discount_type?: 'percentage' | 'flat';
    discount_value?: number;
    currency?: string | null;
    expires_at?: string | null;
    max_redemptions?: number | null;
    notes?: string | null;
  };

  const coupon = await createAdminCoupon({
    adminUserId: admin.id,
    code: body.code ?? '',
    discountType: body.discount_type ?? 'percentage',
    discountValue: body.discount_value ?? 0,
    currency: body.currency ?? null,
    expiresAt: body.expires_at ?? null,
    maxRedemptions: body.max_redemptions ?? null,
    notes: body.notes ?? null,
  });

  return NextResponse.json(coupon, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdminUserFromRequest(request);
  const body = (await request.json()) as { coupon_id?: string; action?: 'retire' };
  await retireAdminCoupon({
    adminUserId: admin.id,
    couponId: body.coupon_id ?? '',
  });
  return NextResponse.json({ success: true }, { status: 200 });
}
```

- [ ] **Step 5: Run tests and typecheck**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`
- `npm run typecheck`

Expected: PASS with admin coupon normalization and route wiring compiled.

- [ ] **Step 6: Commit**

```bash
git add src/features/admin/lib/adminCoupons.ts src/features/admin/lib/adminCouponsData.ts src/features/admin/lib/adminCoupons.test.ts app/api/admin/coupons/route.ts
git commit -m "feat: add admin coupon management api"
```

## Task 8: Add The Admin Coupons Page And Navigation

**Files:**
- Create: `app/admin/coupons/page.tsx`
- Create: `src/features/admin/components/AdminCouponsPage.tsx`
- Modify: `src/features/admin/lib/adminNav.ts`
- Modify: `src/features/admin/components/AdminShell.tsx`

- [ ] **Step 1: Write the failing nav test**

Add to `src/features/admin/lib/adminCoupons.test.ts`:

```ts
import { adminPrimaryNavItems } from './adminNav.ts';

test('adminPrimaryNavItems includes coupons navigation', () => {
  assert.equal(
    adminPrimaryNavItems.some((item) => item.href === '/admin/coupons'),
    true
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`

Expected: FAIL because `/admin/coupons` is not in `adminPrimaryNavItems`.

- [ ] **Step 3: Add the page route and screen**

In `app/admin/coupons/page.tsx`:

```tsx
import RequireAdminSession from '@/src/features/admin/components/RequireAdminSession';
import AdminCouponsPage from '@/src/features/admin/components/AdminCouponsPage';

export const dynamic = 'force-dynamic';

export default function AdminCouponsRoute() {
  return (
    <RequireAdminSession nextPath="/admin/coupons">
      <AdminCouponsPage />
    </RequireAdminSession>
  );
}
```

In `src/features/admin/components/AdminCouponsPage.tsx`:

```tsx
'use client';

import { useEffect, useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import type { AdminCouponListItem } from '@/src/features/admin/lib/adminCoupons';

export default function AdminCouponsPage() {
  const [items, setItems] = useState<AdminCouponListItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '',
    discount_type: 'percentage' as const,
    discount_value: '',
    currency: 'INR',
    expires_at: '',
    max_redemptions: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  async function loadCoupons() {
    return fetch('/api/admin/coupons')
      .then((response) => response.json())
      .then((data) => setItems(Array.isArray(data.items) ? data.items : data))
      .catch((caughtError) =>
        setError(caughtError instanceof Error ? caughtError.message : 'Failed to load coupons.')
      );
  }

  useEffect(() => {
    void loadCoupons();
  }, []);

  async function handleCreateCoupon() {
    setSubmitting(true);

    try {
      const response = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: form.code,
          discount_type: form.discount_type,
          discount_value: Number(form.discount_value),
          currency: form.discount_type === 'flat' ? form.currency : null,
          expires_at: form.expires_at || null,
          max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : null,
          notes: form.notes || null,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error || 'Failed to create coupon.');
      }

      setForm({
        code: '',
        discount_type: 'percentage',
        discount_value: '',
        currency: 'INR',
        expires_at: '',
        max_redemptions: '',
        notes: '',
      });
      await loadCoupons();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Failed to create coupon.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetireCoupon(couponId: string) {
    const response = await fetch('/api/admin/coupons', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coupon_id: couponId, action: 'retire' }),
    });

    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      throw new Error(payload.error || 'Failed to retire coupon.');
    }

    await loadCoupons();
  }

  return (
    <div className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Revenue operations</p>
            <h2 className={styles.sectionTitle}>Discount coupons</h2>
            <p className={styles.sectionBody}>
              Create new coupon codes, monitor redemptions, and retire codes that should stop validating.
            </p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <input
            className={styles.searchInput}
            value={form.code}
            onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))}
            placeholder="Coupon code"
          />
          <button
            type="button"
            className={styles.primaryButton}
            disabled={submitting}
            onClick={() => void handleCreateCoupon()}
          >
            {submitting ? 'Creating...' : 'Create coupon'}
          </button>
        </div>
        {error ? <div className={styles.errorBanner}>{error}</div> : null}
        <div className={styles.tableSection}>
          {items.map((item) => (
            <article key={item.id} className={styles.panel}>
              <p className={styles.sectionTitle}>{item.code}</p>
              <p className={styles.sectionBody}>
                {item.discount_type} • {item.discount_value} • {item.redemption_count} redemptions
              </p>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={item.status === 'retired'}
                onClick={() => void handleRetireCoupon(item.id)}
              >
                {item.status === 'retired' ? 'Retired' : 'Retire coupon'}
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
```

- [ ] **Step 4: Add admin navigation**

In `src/features/admin/lib/adminNav.ts`:

```ts
export type AdminNavItem = {
  href: string;
  label: string;
  icon: 'dashboard' | 'doctors' | 'patients' | 'coupons';
};

export const adminPrimaryNavItems: AdminNavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: 'dashboard' },
  { href: '/admin?workspace=doctors', label: 'Doctors', icon: 'doctors' },
  { href: '/admin?workspace=patients', label: 'Patients', icon: 'patients' },
  { href: '/admin/coupons', label: 'Coupons', icon: 'coupons' },
];
```

And add a `coupons` case to `AdminNavIcon` in `src/features/admin/components/AdminShell.tsx`.

- [ ] **Step 5: Run verification**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`
- `npm run typecheck`

Expected: PASS with the new nav item, admin page route, and icon union compiled.

Manual check:
- open `/admin/coupons`
- create a coupon
- retire the coupon
- verify retired coupons remain visible in the list with status updated

- [ ] **Step 6: Commit**

```bash
git add app/admin/coupons/page.tsx src/features/admin/components/AdminCouponsPage.tsx src/features/admin/lib/adminNav.ts src/features/admin/components/AdminShell.tsx src/features/admin/lib/adminCoupons.test.ts
git commit -m "feat: add admin coupons page"
```

## Task 9: Final Verification And Cleanup

**Files:**
- Modify: any touched files from Tasks 1-8

- [ ] **Step 1: Run the full targeted test suite**

Run:
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/shared/lib/discountCoupons.test.ts`
- `node --experimental-strip-types --experimental-specifier-resolution=node --test src/features/admin/lib/adminCoupons.test.ts`

Expected: PASS for coupon pricing and admin coupon tests.

- [ ] **Step 2: Run static verification**

Run: `npm run typecheck`

Expected: PASS with no TypeScript errors.

- [ ] **Step 3: Manual booking verification**

Check:
- a valid percentage coupon lowers the Razorpay checkout amount
- a valid flat coupon lowers the Razorpay checkout amount
- a zero-total coupon booking skips Razorpay and still records a redemption
- an expired or retired coupon shows a clear patient message
- a second successful booking attempt with the same coupon by the same patient is rejected
- a retired coupon stays visible in admin history

- [ ] **Step 4: Review changed SQL and API contracts**

Check:
- migration is additive and reversible by a follow-up migration
- no route accepts client-computed totals
- redemptions are only written after success paths

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations src/shared/lib src/features/admin app/api app/admin
git commit -m "feat: complete discount coupon booking flow"
```
