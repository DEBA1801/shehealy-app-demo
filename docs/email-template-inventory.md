# SheHealy Email Template Inventory

This document is the source of truth for the app-managed transactional email system in `src/shared/lib/notifications`.

## App-Managed Transactional Emails

| Template key | Audience | Trigger source | Current status | Preview |
| --- | --- | --- | --- | --- |
| `doctor_review_submitted` | Doctor | `queueDoctorReviewSubmittedNotifications` after doctor onboarding submission | Active | Yes |
| `doctor_review_approved` | Doctor | `queueDoctorReviewOutcomeNotification` after admin approval | Active | Yes |
| `doctor_review_changes_requested` | Doctor | `queueDoctorReviewOutcomeNotification` after admin change request | Active | Yes |
| `doctor_access_restored` | Doctor | `queueDoctorReviewOutcomeNotification` after admin restore | Active | Yes |
| `doctor_access_terminated` | Doctor | `queueDoctorReviewOutcomeNotification` after admin terminate | Active | Yes |
| `doctor_review_required` | Admin | `queueDoctorReviewSubmittedNotifications` for admin review alerts | Active | Yes |
| `appointment_requested` | Patient | appointment creation and paid verification flows | Active | Yes |
| `doctor_appointment_requested` | Doctor | appointment creation and paid verification flows | Active | Yes |
| `appointment_status_changed` | Patient | appointment status transitions to `confirmed`, `cancelled`, `no_show` | Active | Yes |
| `doctor_appointment_status_changed` | Doctor | doctor-side appointment status transitions to `confirmed`, `cancelled`, `no_show` | Active | Yes |
| `appointment_rescheduled` | Patient / Doctor | doctor reschedule flow | Active | Yes |
| `appointment_refund_initiated` | Patient | refund processing flow for `initiated` and `completed` states | Active | Yes |
| `appointment_reminder` | Patient / Doctor | scheduled reminder scan | Active | Yes |
| `consultation_note_available` | Patient | completed consultation notes flow | Active | Yes |
| `patient_prescription_pdf` | Patient | doctor prescription send flow with PDF attachment | Active | Yes |
| `follow_up_reminder` | Patient | scheduled follow-up reminder scan | Active | Yes |
| `doctor_payout_processed` | Doctor | payout settlement flow | Active | Yes |
| `healie_cancellation_requested` | Doctor | patient cancellation request flow | Active | Yes |
| `appointment_cancellation_request_declined` | Patient | admin decline cancellation request flow | Active | Yes |
| `urgent_patient_case_opened` | Admin | admin patient risk escalation flow | Active | Yes |
| `appointment_exception_opened` | Admin | appointment exception / cancellation review escalation flow | Active | Yes |

## In-App Notifications Without App Email Templates

These events currently exist only in the user notification catalog and do not render custom transactional emails:

| Event key | Audience | Notes |
| --- | --- | --- |
| `appointment_completed` | Patient | In-app only. Existing consultation note and prescription emails cover the main follow-up communication. |
| `prescription_sent_confirmation` | Doctor | In-app only. No doctor-facing email confirmation is currently sent. |
| `patient_cancellation_requested` | Doctor | Legacy in-app event key. The app email template key is `healie_cancellation_requested`. |

## Removed Dormant Template

- `doctor_review_rejected` was removed from the app email inventory.
- Current admin behavior uses `doctor_review_changes_requested` for non-approved review outcomes, so keeping a separate rejected email template caused drift between product behavior and the template registry.

## Operational Notes

- Email previews are rendered at `/dev/email-preview`.
- Queueing, dispatch, replay, suppression, and provider webhook ingestion all live in `src/shared/lib/notifications/index.ts`.
- App-managed transactional emails are separate from auth/provider emails. See [docs/auth-email-audit.md](/d:/Projects/Web-development/shehealy-app/docs/auth-email-audit.md:1).
