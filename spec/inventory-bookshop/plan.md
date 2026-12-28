# Stock movements and bookshop implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Expenses, accounts and cashbook](../expense-cashbook/spec.md), [Student roster, enrollment, guardians and families](../student-records/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **pgTAP and integration**. Race two sales for last item, allow one posted sale; reject negative stock and foreign location. Replay sale/transfer/return and reconcile movement count and ledger totals.
2. **Browser**. Count stock, record discrepancy with approved reason and show low stock and supplier reports. Authorized return cannot exceed original sale quantity.

## 2. Implement the feature

1. Add scoped inventory and reconciled movement ledger with transaction-level quantity constraints.
2. Add stock/adjustment/reorder views, atomic purchases/sales/returns and verified valuation reports. Integrate scanner after route approval.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
