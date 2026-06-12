# Healer Multi-Bank Accounts Design

**Goal:** Let healers manage multiple bank accounts, require exactly one primary payout account, and ensure payouts always use the primary account.

## Scope

This change updates the healer bank-account data model, healer-facing bank-details UI, and admin payout account selection. It does not change historical payout snapshots.

## Design

- Support multiple bank accounts per healer in `healer_bank_accounts`.
- Mark exactly one account per healer as `is_primary`.
- Prevent primary-account deletion unless the healer chooses a replacement primary account first.
- Keep the bank-details page as a two-column layout:
  - left: add/update form
  - right: saved bank accounts list, view-only cards with actions

## Payout Rule

Admin payout creation must always load the healer's current primary bank account. Existing payout batches continue using their stored bank snapshot values.
