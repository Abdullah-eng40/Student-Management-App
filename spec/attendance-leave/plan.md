# Attendance registers, leave and corrections implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Student roster, enrollment, guardians and families](../student-records/spec.md), [Trusted offline projection, outbox and sync](../offline-sync/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **pgTAP and API**. Reject duplicates and out-of-scope or inactive enrollment, detect non-working date policy, validate overlapping leave and require amendment when locked.
2. **Browser and integration**. Mark 30 students offline, close/reopen and reconnect, each row persists exactly once. A competing operator edit surfaces conflict and only accepted records enter totals/approved alerts.
3. **API**. Payroll consumes approved staff attendance only. An attendance operator cannot inspect unrelated student/HR data.

## 2. Implement the feature

1. Add unique register/session/record migration, reliable enrollment snapshot, change and leave lifecycle.
2. Build authorized manual/bulk marking, lock/approve, corrections and offline adapter. Add leave, staff time and reporting after register verification.
3. Link accepted alerts to notification consent/approval and expose approved staff times to payroll.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
