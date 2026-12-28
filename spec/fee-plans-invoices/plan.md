# Fee plans, invoices and family challans implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Student roster, enrollment, guardians and families](../student-records/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and pgTAP**. Generate PKR 5,000 invoice twice concurrently and see one result. Test February due-day cap, explicit override and changing next-period fee to 5,500 with prior invoice still 5,000.
2. **Integration**. Two sibling invoices appear in one family document and balance exactly once. Future-due items stay current, partial credits remain separate and foreign invoice IDs are denied.
3. **Browser**. Preview intended class/campus and skipped rows before issuing. Issue the same posted lines in two-copy print and dashboard projections.

## 2. Implement the feature

1. Add scoped fee-plan versions, deterministic billing periods and invoice uniqueness. Implement exact totals and durable authorized batch issue.
2. Build plan/version settings and invoice preview/issue, authorized PDF/print and status projections used by Home and reports.
3. Integrate allocations and receipt history after payment service invariants pass.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
