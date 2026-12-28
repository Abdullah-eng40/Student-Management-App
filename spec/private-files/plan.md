# Private storage, uploads and safe streaming implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [School onboarding, tenancy and access control](../tenancy-auth/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and integration**. Upload exactly 5,242,880 and 12,582,912 bytes through deployed ingress, reject each +1 byte and spoofed signatures, wrong checksum, missing chunks and expired sessions.
2. **API**. Retry identical chunk/finalization, reject changed duplicates, verify object/reference atomicity, GET/HEAD/Range denials across tenants and safe headers. Preserve original on failed replacement.
3. **Browser and jobs**. Verify same-origin PDF worker and private preview, Office downloads only and worker cleanup after crash/expiry without retaining orphan data.

## 2. Implement the feature

1. Add private Storage metadata and staging records with scoped grants. Implement chunked ingest, finalization and durable cleanup under actual hosting limits.
2. Implement authorized streaming/preview and copy version-matched PDF.js build assets once the viewer exists.
3. Provide reusable upload client with progress/retry. Integrate result and notice type policies first.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
