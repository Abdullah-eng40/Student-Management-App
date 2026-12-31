# School onboarding, tenancy and access control tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [x] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and api coverage. Create schools A/B with two campuses in A. Cashier in campus A1 gets authorized rows only. Deny direct grants/RPC, cross-tenant IDs, campus A2, export, role edits and spoofed actor/context.
- [x] T03. Add api and browser coverage. Reject arbitrary owner grants and invalid Origin, rotate session after scope change, revoke an existing session immediately and keep credentials out of logs/bundles.
- [ ] T04. Add pgtap coverage. Provision a default campus exactly once and reject archive with any active/reference constraint. Only platform authority changes entitlements.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [x] F01. Add private schema, composite school keys, grants/RLS and server-only session/Auth boundaries. Seed synthetic schools and least-privilege test roles.
- [ ] F02. Build invite/revoke, context switching, school setup and audited role actions through scoped services. Connect management routes and conditional links to verified session context.
- [ ] F03. Add campus roll-up and entitlement views after P0 checks pass.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.

### Evidence from isolated verification

- Before implementation, the session endpoint check failed with 404 instead of 401. Three further tenancy tests stopped because their synthetic session fixtures had yet to be added.
- The final API run passed 21 Vitest checks, including 7 tenancy scenarios. The full browser run passed 8 Chromium checks, including synthetic password sign-in, campus switching, sign-out and the closed admissions gate. The production build, TypeScript compilation, lint, 14 baseline unit checks and 4 baseline browser checks passed.
- The tests used real disposable PostgreSQL with the restricted login and a synthetic loopback Auth provider. Native database assertions verified blocked direct reads of session and membership secrets, operator-only onboarding, default campus idempotency, protected admissions entitlement, and RLS context clearing after commit. Browser script checks found neither the synthetic Auth key nor the provider password endpoint.
- Authorization checks covered anonymous and expired sessions, request scope spoofing, existing foreign school and campus records, cashier roster access, denied role changes, invalid Origins, immediate revocation, and stale cookies after switching or signing out. Profile settings and campus create/archive were tested at the API boundary.
- Linux CI now includes the acceptance runner. The evidence above is from local runs. The standalone `supabase test db` pgTAP suite remains unrun because the local Supabase stack and extension are unavailable.

### Open gates

- F02 supports basic school settings, campus administration, scoped role updates and provisioning a pending membership for an existing verified Auth identity. Hosted invitation delivery, live provider sign-in verification, private branding uploads and the remaining school setup dependencies are open. The campus archive guard covers default and current membership/enrollment dependencies. The posted-finance guard must be verified when the finance dependency lands.
- T02 and T04 remain open for the standalone pgTAP run and applicable dependent protected resources. T05 and V01 remain open for the remaining verification evidence. F03 remains deferred under PRD §12.
- V02 and the admissions release gate remain open. Admissions defaults to disabled per school. Its existing routes and Settings link are available only when the protected school entitlement and the actor's role allow it. The successful admissions fixtures used synthetic schools with the entitlement enabled. [Admissions dependencies](../admissions-promotion/tasks.md#verification)
