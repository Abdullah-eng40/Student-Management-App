# Dashboards, reports and durable exports implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Fee collection, receipts, reversals and cash closing](../payments-receipts-closing/spec.md), [Attendance registers, leave and corrections](../attendance-leave/spec.md), [Private storage, uploads and safe streaming](../private-files/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and API**. Empty classrooms and zero denominators are handled, historical class survives transfer, December/January periods correct, credits and reversal totals reconcile and campus/granularity filters do not leak.
2. **Integration and browser**. CSV formula inputs, safe filenames and minimal output match displayed sums. Deny unauthorized export and downloading by foreign ID. Replay worker without duplicate final artifact.
3. **Performance and browser**. Exercise indexed paging and authorized drill-down with PRD-sized synthetic school; spreadsheet/PDF print fits, archived artifacts expire and offline figures show last sync.

## 2. Implement the feature

1. Build shared scoped aggregations and report catalogue with permission and enabled-source checks. Start with pilot roster/fees/attendance, use additional sources as they are verified.
2. Implement front-end filters, drill-down and scoped export workers; store artifacts through private-files and enforce expiry on download.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
