# Doctor Multi-Bank Accounts Design

**Goal:** Let doctors manage multiple bank accounts, require exactly one primary payout account, and ensure payouts always use the primary account.

## Scope

This change updates the doctor bank-account data model, doctor-facing bank-details UI, and admin payout account selection. It does not change historical payout snapshots.

## Design

- Support multiple bank accounts per doctor in `doctor_bank_accounts`.
- Mark exactly one account per doctor as `is_primary`.
- Prevent primary-account deletion unless the doctor chooses a replacement primary account first.
- Keep the bank-details page as a two-column layout:
  - left: add/update form
  - right: saved bank accounts list, view-only cards with actions

## Payout Rule

Admin payout creation must always load the doctor's current primary bank account. Existing payout batches continue using their stored bank snapshot values.
