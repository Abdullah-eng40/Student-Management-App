# Classes, calendar, subjects and staff assignments implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [School onboarding, tenancy and access control](../tenancy-auth/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **pgTAP and integration**. Reject case/space duplicate grades in the same scope and invalid cross-campus references. Race class archive against assignment and verify neither state creates an orphan.
2. **Unit and browser**. An inactive historical assignment remains queryable but leaves the active count. A school-local holiday is reflected in authorized calendar views.
3. **API**. Academic coordinator can read authorized assignment fields but receives a denied response for private staff documents outside explicit grants.

## 2. Implement the feature

1. Add shared calendar/catalog and staff assignment migrations and normalized constraints.
2. Build scoped CRUD/archive services and paginated lists. Cooperate with student-records migrations on the enrollment foreign key and concurrency guard.
3. Connect calendar and staff availability to timetable, attendance and academic modules.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
