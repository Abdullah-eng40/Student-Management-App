# HR, salary plans and payroll implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Classes, calendar, subjects and staff assignments](../classes-calendar-staff/spec.md), [Attendance registers, leave and corrections](../attendance-leave/spec.md), [Expenses, accounts and cashbook](../expense-cashbook/spec.md), [Private storage, uploads and safe streaming](../private-files/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and pgTAP**. Freeze approved attendance and plan versions; a later plan edit leaves prior payslip intact. Reject duplicate school period run, invalid role and unapproved deductions.
2. **API and browser**. Approve and partially disburse, replay lost response with same ledger posting, reverse under permission. HR/cashier/attendance officer see only their allowed slices.

## 2. Implement the feature

1. Extend base staff schema with scoped HR details and documents. Add effective salary plans, run inputs and approval snapshots.
2. Implement authorized HR register, payslips and disbursements through expense ledger, with historical reporting.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
