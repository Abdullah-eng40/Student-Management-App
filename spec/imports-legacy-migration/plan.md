# Roster import and legacy migration implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Student roster, enrollment, guardians and families](../student-records/spec.md), [Private storage, uploads and safe streaming](../private-files/spec.md), [Fee plans, invoices and family challans](../fee-plans-invoices/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and API**. Parse BOM, quoted commas, headerless/paste/XLSX, empty rows and missing/invalid school lookup. Reject credential columns and explicit unsupported XLS. Return source row numbers.
2. **API and pgTAP**. Retry a mixed-validity commit and preserve stable IDs and accurate counters. Reject foreign classes/fee plans and confirm no inferred guardian linkage.
3. **Migration integration**. Restore a synthetic snapshot, migrate twice, check months 0 and 11, retain historic payments and flag unknown billed amounts or tenant mapping. Compare counts, exact balances and private file access before cutover.

## 2. Implement the feature

1. Build format-aware parsers, safe preview and revalidation services; resolve fee-plan checks against fee-plans-invoices.
2. Implement durable bounded commit jobs and import review. Extend templates only as receiving modules validate their rules.
3. Version migration mappings and reconcile student/class, finance and private objects in isolated staging before cutover.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
