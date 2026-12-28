# Consent-aware messaging and fee reminders implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Announcements and notice board](../announcements/spec.md), [Fee collection, receipts, reversals and cash closing](../payments-receipts-closing/spec.md), [Operations, audit, durable jobs and recovery](../operations/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and API**. Preview two siblings, unauthorized contact and opted-out guardian. Counts and message data reflect approved eligibility, and opted-out-after-preview is suppressed at dispatch.
2. **Worker integration**. Simulate timeout/unknown, rate limit and lost acknowledgment. Keep attempt log, do not duplicate or retry a confirmed send, and enforce quota.
3. **Browser**. Operator without approval cannot send, provider disabled remains unavailable, contacts and notices outside campus remain hidden.

## 2. Implement the feature

1. Implement recipient projection, consent, templates, preview and scope-sensitive audit.
2. Create durable outbox linked to approval, retries and records; integrate approved sandbox adapters only after policy and cost confirmation.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
