# Student roster, enrollment, guardians and families implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [School onboarding, tenancy and access control](../tenancy-auth/spec.md), [Classes, calendar, subjects and staff assignments](../classes-calendar-staff/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **pgTAP and API**. Reject duplicate admission number and cross-school or invalid class enrollment. Permit same number in two schools and same name for different admission numbers.
2. **Browser and integration**. Transfer a student, then archive. Prior class and receipts remain reportable. The 12-month grid matches canonical balances for its selected year.
3. **API**. Link two siblings after verified contact. Reject guessed and cross-school linkage. Permit cashier/attendance staff only their allowed profile projection.

## 2. Implement the feature

1. Add students, enrollments, family and guardian tables with scoped identity/history constraints. Build authorized search, filter, validation and mutation services.
2. Build roster, detail, family management and transfer/archive UIs with explicit state and audit. Integrate fee, attendance, academic and file projections as modules reach their gates.
3. Wire approved roster/draft projections through offline-sync with version checks and enrollment dependency ordering.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
