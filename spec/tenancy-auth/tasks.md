# School onboarding, tenancy and access control tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and api coverage. Create schools A/B with two campuses in A. Cashier in campus A1 gets authorized rows only. Deny direct grants/RPC, cross-tenant IDs, campus A2, export, role edits and spoofed actor/context.
- [ ] T03. Add api and browser coverage. Reject arbitrary owner grants and invalid Origin, rotate session after scope change, revoke an existing session immediately and keep credentials out of logs/bundles.
- [ ] T04. Add pgtap coverage. Provision a default campus exactly once and reject archive with any active/reference constraint. Only platform authority changes entitlements.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add private schema, composite school keys, grants/RLS and server-only session/Auth boundaries. Seed synthetic schools and least-privilege test roles.
- [ ] F02. Build invite/revoke, context switching, school setup and audited role actions through scoped services. Connect management routes and conditional links to verified session context.
- [ ] F03. Add campus roll-up and entitlement views after P0 checks pass.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
