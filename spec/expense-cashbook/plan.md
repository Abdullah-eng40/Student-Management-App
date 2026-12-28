# Expenses, accounts and cashbook implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Fee collection, receipts, reversals and cash closing](../payments-receipts-closing/spec.md), [Private storage, uploads and safe streaming](../private-files/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **pgTAP and API**. Reject invalid account campus, overscoped actor, double approval/posting and reversal beyond posted amount. Retry the same expense and reconcile exact debit/credit movements.
2. **Browser and integration**. Create, approve, post and reverse with distinct authorized actors. Verify a payroll or stock linked record appears exactly once in totals, with audit and scoped export.

## 2. Implement the feature

1. Build account/category/expense state and exact shared posting references with transactional audit.
2. Add management review/approval, cashbook, account filters and finance export. Provide a single integration path for payroll and inventory sources.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
