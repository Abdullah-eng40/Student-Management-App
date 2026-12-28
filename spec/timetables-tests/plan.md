# Timetables and test schedules implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Classes, calendar, subjects and staff assignments](../classes-calendar-staff/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and API**. Reject start-only/end-only, start >= end and out-of-term or incompatible resources. Keep ordered daily/weekly events and correct local date labels.
2. **pgTAP and browser**. Concurrent overlapping teacher, room and class reservations cannot both publish. Scope filters properly, log authorized substitution and show approved printable schedule.

## 2. Implement the feature

1. Add room/schedule schema and overlap validation, then build P0 test schedule and class calendar.
2. Build timetable draft/publish, overlap UI, substitutions, authorized filters and export. Integrate optional reviewed AI suggestions only after deterministic validation.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
