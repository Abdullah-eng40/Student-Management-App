# Fee collection, receipts, reversals and cash closing implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Fee plans, invoices and family challans](../fee-plans-invoices/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **pgTAP and API**. Issue 5,000, post 2,000, replay after lost response and keep same receipt/due 3,000. Post distinct 3,000 then reverse it with approval. Verify paid then due 3,000, exact allocations and retained originals.
2. **API**. Race allocations and reversals, reject over-allocation, amount mismatch, unauthenticated approval and foreign invoice/receipt/report IDs. Replay different payload with same ID yields conflict.
3. **Browser and integration**. Exclude offline pending from settled cash, preserve actual/expected discrepancy and audited reopen, print confirmed vs provisional receipt and handle December to January correctly without NaN.

## 2. Implement the feature

1. Implement scoped immutable payment/allocation/reversal and cash closing transactions with operation fingerprint, audit and projection consistency.
2. Build collection review, pending/posted/retry states, receipts, filtering and daily close approval. Integrate approved outbox replay and expose reports/reconciliation queries.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
