# School onboarding, tenancy and access control

**Priority** P0/P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.1, §6, §7–7.2 and §13.

## Entry points and boundaries

`/login`, `/setup`, `/settings`, `/settings/roles`; `/api/v1/auth/*`, `/schools`, `/campuses`, `/memberships`, `/settings` and audit.

Enforce authenticated actor, active school, campus, resource and permission per operation with default deny. Use transaction-local verified context and a restricted non-BYPASSRLS PostgreSQL role; narrowly authorize server-only Auth/Storage jobs.

## Requirements

- **FR-TEN-001**. Provision the first owner through a protected operation. Verify backend availability and configure slug, school identity/contact, currency PKR, Asia/Karachi, locale, academic year, branding and receipt settings.
- **FR-TEN-002**. Create one default campus and scope school/campus relationships. Archive safely when there are no active enrollments, memberships or posted finance dependencies.
- **FR-TEN-003**. Invite and provision stable users, assign explicit school/branch/module roles, transition pending/active/suspended/revoked, audit and revoke sessions.
- **FR-TEN-004**. Enforce view/create/update/approve/publish/reverse/export/sync per resource. Rotate opaque hashed sessions at login or role/scope change, recheck revocation every request, validate mutation Origin including logout and use secure HttpOnly SameSite cookies.
- **FR-TEN-005**. Allow authorized campus switching and aggregated views. Manage entitlements/subscription from controlled platform back office.

## Offline policy

No privileged offline actions. Scope changes lock the old device partition and surface pending work.

## Acceptance scenarios

1. **pgTAP and API**. Create schools A/B with two campuses in A. Cashier in campus A1 gets authorized rows only. Deny direct grants/RPC, cross-tenant IDs, campus A2, export, role edits and spoofed actor/context.
2. **API and browser**. Reject arbitrary owner grants and invalid Origin, rotate session after scope change, revoke an existing session immediately and keep credentials out of logs/bundles.
3. **pgTAP**. Provision a default campus exactly once and reject archive with any active/reference constraint. Only platform authority changes entitlements.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
