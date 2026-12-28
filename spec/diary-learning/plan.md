# Diary, homework, question bank and content implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Timetables and test schedules](../timetables-tests/spec.md), [Assessments, marks, grading and results](../exams-marks-results/spec.md), [Private storage, uploads and safe streaming](../private-files/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **API and browser**. Publish diary only to authorized class and reject mismatched subject/date. Record missing/unpublished diary separately from completed tests.
2. **Unit and API**. Flag duplicate bank item and out-of-bounds marks/difficulty. Printing student paper excludes answer key and cross-tenant questions. Audit explicit approval before publication.
3. **API**. Content defaults gated. Reject unauthorized link/file/media and enforce scoped withdrawal and retention.

## 2. Implement the feature

1. Build diary lifecycle and test/diary overview from the scheduling service.
2. Add licensed bank, constrained paper builder and separated print views.
3. Gate approved resource metadata and file/link workflows behind entitlement and reviewed retention.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
