# Doctor Payout History Pagination Design

**Goal:** Paginate `/doctor/payouts` with classic numbered pagination showing 5 payout transactions per page while keeping the experience fast and smooth.

## Scope

This change only affects the doctor payout history list and its backing API/data flow. The payout detail drawer stays in place and should continue to open individual payout records by ID.

## Design

The doctor payouts list will move from a full-history fetch to true server-side pagination. The server page load will request page `1` with a limit of `5`, and subsequent client requests will pass `status`, `page`, and `limit` to the existing doctor payouts API.

The payouts response will include:

- `items`
- `summary`
- `status`
- `page`
- `limit`
- `total`
- `total_pages`

The table UI will render only the active page's 5 rows and show classic numbered pagination controls below the table. Changing page or filter will fetch only the needed rows, disable the controls during the request, and keep the table shell on screen to avoid a jarring full-page loading state.

## Performance Notes

The key performance improvement is reducing both database payload size and client rendering work for payout history. Pagination metadata will come from the paginated query so the UI can render page numbers without downloading all rows first.

## Validation

- Confirm the first server render requests only 5 payout rows.
- Confirm the API accepts `page` and `limit`.
- Confirm the doctor payouts page shows numbered pagination controls.
- Confirm switching pages does not show the full-page loading skeleton.
