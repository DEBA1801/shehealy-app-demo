# SheHealy Admin Panel Roles & Permissions

This document defines the Role-Based Access Control (RBAC) model, maps granular permissions to administrative roles, and establishes access policies for sensitive patient and financial data.

---

## 1. Administrative Roles

1. **Super Admin**: Full platform access. Authorized to manage other administrative accounts, configure global system settings, and update AI model prompts.
2. **Operations Admin**: Focuses on daily bookings, slot conflicts, notifications, and healer/healie rosters.
3. **Professional Verification Admin**: Handles reviewing healer applications, verifying credentials, and approving/restricting profiles.
4. **Support Admin**: Handles contact enquiries, feedback, complaints, and ticket resolution.
5. **Finance Admin**: Manages refund requests, payout batches, coupons, and donation telemetry.
6. **Safety Reviewer**: Authorized to review flagged EIVA chat transcripts for high-risk words or crisis escalations.
7. **Analyst**: Accesses aggregate dashboards, metrics, and anonymized logs for business reports.
8. **Read-only Admin**: Diagnostic access across public rosters. Restricted from running any mutative actions.

---

## 2. Granular Permissions Map

| Permission Code | Description | Authorized Roles |
| :--- | :--- | :--- |
| `users.view` | View patient (healie) directory. | Super Admin, Operations, Support, Analyst, Read-only |
| `users.suspend` | Suspend or reactivate patient accounts. | Super Admin, Operations |
| `healers.view` | View healer directory. | Super Admin, Operations, Verification, Support, Analyst, Read-only |
| `healers.approve` | Approve application and publish to directory. | Super Admin, Verification |
| `healers.suspend` | Terminate or restrict healer accounts. | Super Admin, Verification, Operations |
| `appointments.view` | View schedules and video room telemetry. | Super Admin, Operations, Support, Analyst, Read-only |
| `appointments.modify` | Reschedule or cancel appointments. | Super Admin, Operations |
| `payments.view` | View transaction logs and payouts. | Super Admin, Finance, Analyst, Read-only |
| `payments.refund` | Trigger Razorpay refunds. | Super Admin, Finance |
| `eiva.analytics.view` | View EIVA usage graphs. | Super Admin, Analyst, Operations |
| `eiva.safety.review` | Access flagged chat transcript segments. | Super Admin, Safety Reviewer |
| `eiva.transcript.full` | View unredacted patient-virtual assistant logs. | Super Admin (Only logged in audit trail) |
| `content.manage` | Add or edit blog posts, FAQ, and resources. | Super Admin, Operations |
| `settings.manage` | Edit system integration keys and locks. | Super Admin |
| `audit_logs.view` | View the immutable admin audit trail. | Super Admin, Analyst |

---

## 3. Sensitive Data Access Policies

> [!CAUTION]
> Private mental and emotional health logs must be treated with maximum confidentiality. Unauthorized exposure is a violation of user trust and compliance policies.

### EIVA Chat Transcripts
- **Anonymized Analytics**: Standard analytics only expose average message count, session duration, and session counts.
- **Redacted Transcripts**: Safety Reviewers checking alerts see text fragments where safety triggers occurred, with personal identifiers (names, phone numbers, emails) automatically redacted.
- **Full Transcripts**: Only viewable under explicit dispute cases by a Super Admin. Every single viewing of a full transcript MUST insert a record into the immutable audit trail detailing the actor, target, timestamp, and justification.

### Financial Secrets & Payout Info
- **Secrets**: Razorpay API secrets, bank account private keys, and decryption salts must never be exposed to the client.
- **Account Numbers**: Healer bank details must show only masked strings (e.g. `******4321`) on the dashboard interface.
