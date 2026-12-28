# Announcements and notice board implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [School onboarding, tenancy and access control](../tenancy-auth/spec.md), [Private storage, uploads and safe streaming](../private-files/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and API**. Reject inconsistent audience, past expiry, disallowed format and 12,582,913-byte attachment. Accept supported attachment at 12,582,912 bytes.
2. **Browser and jobs**. Schedule and expire a notice while app is closed. Verify active online and cached offline feeds exclude expired/withdrawn items; unauthorized campus cannot view it.
3. **API**. Recipient events target only verified scope, operator without publish permission cannot change state and retention export redacts unnecessary contact details.

## 2. Implement the feature

1. Add notice audience lifecycle, narrow recipient events and working expiry/cleanup jobs.
2. Build list, filters, drafts, review/preview, authorized publishing, notice calendar and retained export. Integrate validated file and cached metadata policy.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
