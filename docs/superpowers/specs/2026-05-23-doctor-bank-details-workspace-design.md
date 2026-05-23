# Doctor Bank Details Workspace Design

**Goal:** Move doctor bank account management out of `/doctor/earnings` into a dedicated workspace under Earnings and make payout setup explicitly required.

## Scope

This change affects doctor navigation, the doctor earnings page, and a new doctor bank details page. The existing `/api/doctor/bank-account` API remains the save/load interface for bank account data.

## Design

- Add `Bank details` as a submenu item under `Earnings` in the doctor sidebar.
- Create a dedicated route at `/doctor/bank-details`.
- Remove the editable bank account form from `/doctor/earnings`.
- Replace the earnings-page bank section with a clear payout setup status card:
  - If bank details are missing: show a strong required-setup prompt with a CTA to `Add bank details`.
  - If bank details exist: show a masked summary with a CTA to `Manage bank details`.

The dedicated bank details page should frame the task as payout setup, not passive profile data. Its copy should explain that this is where SheHealy sends doctor payouts. When an account already exists, the page should show a masked summary and let the doctor explicitly choose `Update bank details`.

## UX Notes

This combines a dedicated information architecture change with a first-time setup gate:

- Information architecture: a clear submenu location under Earnings.
- Setup gate: a prominent non-dismissed callout on the Earnings page when bank details are missing.

## Validation

- Confirm the doctor sidebar shows `Bank details` under `Earnings`.
- Confirm `/doctor/bank-details` renders the dedicated workflow copy.
- Confirm `/doctor/earnings` no longer contains the inline bank form and instead routes to the dedicated page.
