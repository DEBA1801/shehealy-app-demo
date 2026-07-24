# SheHealy Email Template Inventory

This document is the source of truth for the app-managed transactional email system in `src/shared/lib/notifications`.

## App-Managed Transactional Emails

| Template key | Audience | Trigger source | Current status | Preview |
| --- | --- | --- | --- | --- |
| `healer_review_submitted` | Healer | `queueHealerReviewSubmittedNotifications` after healer onboarding submission | Active | Yes |
| `healer_review_approved` | Healer | `queueHealerReviewOutcomeNotification` after admin approval | Active | Yes |
| `healer_review_changes_requested` | Healer | `queueHealerReviewOutcomeNotification` after admin change request | Active | Yes |
| `healer_access_restored` | Healer | `queueHealerReviewOutcomeNotification` after admin restore | Active | Yes |
| `healer_access_terminated` | Healer | `queueHealerReviewOutcomeNotification` after admin terminate | Active | Yes |
| `healer_review_required` | Admin | `queueHealerReviewSubmittedNotifications` for admin review alerts | Active | Yes |
| `appointment_requested` | Healie | appointment creation and paid verification flows | Active | Yes |
| `healer_appointment_requested` | Healer | appointment creation and paid verification flows | Active | Yes |
| `appointment_status_changed` | Healie | appointment status transitions to `confirmed`, `cancelled`, `no_show` | Active | Yes |
| `healer_appointment_status_changed` | Healer | healer-side appointment status transitions to `confirmed`, `cancelled`, `no_show` | Active | Yes |
| `appointment_rescheduled` | Healie / Healer | healer reschedule flow | Active | Yes |
| `appointment_refund_initiated` | Healie | refund processing flow for `initiated` and `completed` states | Active | Yes |
| `appointment_reminder` | Healie / Healer | scheduled reminder scan | Active | Yes |
| `consultation_note_available` | Healie | completed consultation notes flow | Active | Yes |
| `healie_prescription_pdf` | Healie | healer prescription send flow with PDF attachment | Active | Yes |
| `follow_up_reminder` | Healie | scheduled follow-up reminder scan | Active | Yes |
| `healer_payout_processed` | Healer | payout settlement flow | Active | Yes |
| `healie_cancellation_requested` | Healer | healie cancellation request flow | Active | Yes |
| `appointment_cancellation_request_declined` | Healie | admin decline cancellation request flow | Active | Yes |
| `urgent_healie_case_opened` | Admin | admin healie risk escalation flow | Active | Yes |
| `appointment_exception_opened` | Admin | appointment exception / cancellation review escalation flow | Active | Yes |
| `eiva_subscription_started` | Healie | successful EIVA subscription activation | Active | Yes |
| `eiva_subscription_cancelled` | Healie | app cancellation and `subscription.cancelled` webhook flows | Active | Yes |
| `eiva_subscription_rejoined` | Healie | successful authorization of a scheduled EIVA rejoin | Active | Yes |
| `eiva_payment_pending` | Healie | first `subscription.pending` transition | Active | Yes |
| `eiva_payment_halted` | Healie | `subscription.halted` after retries are exhausted | Active | Yes |
| `eiva_payment_recovered` | Healie | pending or halted subscription returns to active | Active | Yes |

## In-App Notifications Without App Email Templates

These events currently exist only in the user notification catalog and do not render custom transactional emails:

| Event key | Audience | Notes |
| --- | --- | --- |
| `appointment_completed` | Healie | In-app only. Existing consultation note and prescription emails cover the main follow-up communication. |
| `prescription_sent_confirmation` | Healer | In-app only. No healer-facing email confirmation is currently sent. |
| `healie_cancellation_requested` | Healer | Legacy in-app event key. The app email template key is `healie_cancellation_requested`. |

## Removed Dormant Template

- `healer_review_rejected` was removed from the app email inventory.
- Current admin behavior uses `healer_review_changes_requested` for non-approved review outcomes, so keeping a separate rejected email template caused drift between product behavior and the template registry.

## Operational Notes

- Email previews are rendered at `/dev/email-preview`.
- Queueing, dispatch, replay, suppression, and provider webhook ingestion all live in `src/shared/lib/notifications/index.ts`.
- App-managed transactional emails are separate from auth/provider emails. See [docs/auth-email-audit.md](/d:/Projects/Web-development/shehealy-app/docs/auth-email-audit.md:1).
