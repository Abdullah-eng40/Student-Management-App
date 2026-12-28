# Operations, audit, durable jobs and recovery implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [School onboarding, tenancy and access control](../tenancy-auth/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **pgTAP and integration**. Race job claims, simulate worker crash then expired lease, retry and converge to one result. Reject wrong worker identity and verify finance audit immutability.
2. **Browser and API**. Expose only scoped liveness/readiness and safe 100-event sync log with pause/retry controls. Redact keys, raw credentials and uploaded content from audit and health.
3. **Staging recovery**. Restore database plus private objects to isolated environment. Compare counts, tenant isolation, file checksums, journal cursor, finance fixture, RPO/RTO and support/runbook gate.

## 2. Implement the feature

1. Implement shared audit and jobs primitives, watchdogs and safe health models. Integrate sync/device views with offline-sync.
2. Build authorized operations controls and dashboards. Document approved hosting/load test, monitoring, backup, restoration and incident response.
3. Run synthetic pilot readiness checks before any production authorization.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
