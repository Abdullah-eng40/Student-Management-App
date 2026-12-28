# Trusted offline projection, outbox and sync implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [School onboarding, tenancy and access control](../tenancy-auth/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Browser and unit**. Reload a trusted partition, fail wrong passphrase/expired lease/clock skew, ensure previous school cannot be unlocked by the next actor and warn when writes would be stranded.
2. **Integration and pgTAP**. Reproduce lost ACK, duplicate mutation changed payload, class→enrollment→invoice→cash and file→publication prerequisites, cross-tab race, revocation and rebase after cursor retention; no duplicates or resurrected tombstones.
3. **Browser**. Simulate storage denial/quota and pause; surface actionable blocked items, retry network failures and preserve unresolved local edits after pulling a concurrent change.

## 2. Implement the feature

1. Add trusted device/session verification and local Dexie schema with encrypt/lock, safe migrations and one sync runner.
2. Implement scoped idempotency receipts and journal, versioned sync services and device/diagnostic UI.
3. Connect roster, attendance and cash adapters in their feature slices; exercise encryption, replay, revocation and conflict cases together.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
