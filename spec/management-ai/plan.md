# Optional management assistance implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Dashboards, reports and durable exports](../reports-exports/spec.md), [Timetables and test schedules](../timetables-tests/spec.md), [Diary, homework, question bank and content](../diary-learning/spec.md), [Operations, audit, durable jobs and recovery](../operations/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **API**. Use two schools, role-denied metrics, forged scope and injection fixtures. Verify isolation, tool allowlist, output provenance, data minimization and no mutation capability.
2. **Integration and browser**. Entitlement disabled rejects query, quota blocks requests, reviewable suggestions stay draft until explicit authorized action and ordinary reports still load.

## 2. Implement the feature

1. Approve provider/data handling and wire allowlisted scoped report adapters with typed arguments, evidence and quotas.
2. Add management UI for bounded queries and optional suggestions. Review privacy fixtures, audit and human approval handoff before activation.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
