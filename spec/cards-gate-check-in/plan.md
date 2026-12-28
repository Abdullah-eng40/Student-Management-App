# ID cards, QR gate and optional staff hardware implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Student roster, enrollment, guardians and families](../student-records/spec.md), [Attendance registers, leave and corrections](../attendance-leave/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and browser**. Inspect printed fields and code payload for no balances, phone, address or raw identity. Revoked/reissued and wrong-campus scans show exception. Repeated and offline events dedupe.
2. **Browser and integration**. Camera is granted only on the approved route, manual and keyboard inputs function, and optional staff connector is disabled until approved. Connector fixture stores timestamps/event IDs and applies retention.

## 2. Implement the feature

1. Implement scoped card issuance/revocation/token resolution and print templates.
2. Build authorized scanning station with manual fallback, deduplication and camera permissions policy. Review optional hardware behind entitlement and use synthetic events.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
