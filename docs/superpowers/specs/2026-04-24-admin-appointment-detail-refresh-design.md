# Admin Appointment Detail Refresh Design

## Goal

Refresh the admin appointment detail page so an operations admin can quickly understand the appointment state, patient and doctor context, schedule, pricing, and Razorpay payment identifiers.

## Scope

- Update the admin appointment detail UI at `/admin/appointments/[appointmentId]`.
- Improve labels and empty-state copy so the page reads clearly for an admin.
- Display both Razorpay order ID and Razorpay payment ID when payment data exists.
- Keep the existing API and data loading path unless implementation discovers the IDs are not exposed.

## Approach

Use the existing admin detail layout and styles as the foundation, then polish the hierarchy:

- Header: present an "Appointment overview" with consultation mode, date/time, doctor, appointment status, payment status, and coupon badge when available.
- Summary: keep fast-scan cards for patient, doctor, payment amount, and payment state.
- Detail sections: organize content as "Patient contact", "Doctor assigned", "Schedule", "Payment and pricing", and "Clinical notes".
- Payment section: show base amount, discount, final amount, payment amount, payment source, Razorpay order ID, and Razorpay payment ID.
- Copy: use plain operational labels and specific fallbacks such as "No Razorpay payment ID yet" for pending payments.

## Data Flow

The page uses `useAdminAppointmentDetail`, which fetches `AdminAppointmentDetail` from `/api/admin/appointments/[appointmentId]`. `AdminAppointmentDetail.payment` already uses `AppointmentPaymentSummary`, which includes `razorpay_order_id` and `razorpay_payment_id`, so the UI can render both values directly.

## Error And Empty States

- Loading state should say the page is loading appointment, patient, doctor, and payment details.
- Error state should keep the current back-to-appointments action.
- Missing payment record should be explicit: no payment has been created for the appointment.
- Missing Razorpay payment ID should explain that it appears after checkout is verified or captured.

## Testing

- Run the project typecheck.
- Inspect the edited page in browser if the local dev server can be started.
- Confirm the payment section displays Razorpay order ID and Razorpay payment ID from existing detail data.
