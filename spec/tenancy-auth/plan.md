# School onboarding, tenancy and access control implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Next.js app shell and accessibility](../app-shell/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **pgTAP and API**. Create schools A/B with two campuses in A. Cashier in campus A1 gets authorized rows only. Deny direct grants/RPC, cross-tenant IDs, campus A2, export, role edits and spoofed actor/context.
2. **API and browser**. Reject arbitrary owner grants and invalid Origin, rotate session after scope change, revoke an existing session immediately and keep credentials out of logs/bundles.
3. **pgTAP**. Provision a default campus exactly once and reject archive with any active/reference constraint. Only platform authority changes entitlements.

## 2. Implement the feature

1. Add private schema, composite school keys, grants/RLS and server-only session/Auth boundaries. Seed synthetic schools and least-privilege test roles.
2. Build invite/revoke, context switching, school setup and audited role actions through scoped services. Connect management routes and conditional links to verified session context.
3. Add campus roll-up and entitlement views after P0 checks pass.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
