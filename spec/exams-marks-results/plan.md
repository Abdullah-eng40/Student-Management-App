# Assessments, marks, grading and results implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Student roster, enrollment, guardians and families](../student-records/spec.md), [Classes, calendar, subjects and staff assignments](../classes-calendar-staff/spec.md), [Private storage, uploads and safe streaming](../private-files/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and API**. Distinguish zero, missing, exempt and absent; reject score above max, overlapping bands and stale grading versions. Check exact thresholds and allowed partial publication label.
2. **Browser and integration**. List/upload/preview/download a class result through private-files; publish then withdraw. Validate individual result ID denied outside its authorized user scope and no shared file leaks marks.
3. **pgTAP**. Reject duplicate assessment/subject/enrollment mark and concurrent unauthorized publish/mark mutation. A new grade policy preserves historical report card results.

## 2. Implement the feature

1. Deliver assessment/datesheets and P0 private class-file lifecycle first.
2. Add marks editor/import, grade policy engine, audited lock/publish and report card render/stream with scoped history.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
