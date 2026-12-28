# Payment links and gateway reconciliation implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Fee collection, receipts, reversals and cash closing](../payments-receipts-closing/spec.md), [Operations, audit, durable jobs and recovery](../operations/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Sandbox integration**. Wrong signature, amount, currency or merchant reference does not post payment. Duplicates and out-of-order events converge to one canonical posting; retries/refund/chargeback link intact.
2. **Browser and API**. Disabled provider refuses requests. An authorized cashier sees reconciliation exceptions and records review; a client redirect or screenshot cannot confirm settlement.

## 2. Implement the feature

1. Confirm provider contract and sandbox. Define adapter, verified inbound event envelope, unique constraints and settlement state machine.
2. Wire accepted transactions to the existing ledger service and provide scoped reconciliation, dead-letter and retry views.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
