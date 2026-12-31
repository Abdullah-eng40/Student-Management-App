# Admissions, promotion and transfer certificates tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [x] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [x] T02. Add API and pgTAP coverage. Race repeated admission conversion requests. Verify one new stable student and enrollment. Reject conversion from rejected status or stale duplicate match.
- [x] T03. Add browser and integration coverage. Preview mixed cohort rollover with repeat/hold/graduation/unmapped cases. Only approved rows move, past enrollments remain and certificates match the effective transfer.
- [x] T04. Run the new tests and record expected failures for the behaviors still missing.

The disposable PostgreSQL fixture provisions both schools, all actors and the stale duplicate student. The API and browser tests use hashed, expiring sessions and the application's scoped runtime queries. The runner reseeds between suites.

The production build and local acceptance run passed all 14 Vitest checks and 6 Chromium checks. The standalone pgTAP suite still requires the local Supabase stack and extension. [Test commands](plan.md#run-the-acceptance-tests)

## Feature work

- [x] F01. Add admissions state transitions and immutable history, operation receipts and promotion job records.
- [ ] F02. Build intake search, accepted conversion, promotion preview and approval, then scoped certificate/letter templates.

Registrars can record enquiries and advance intake through document and review statuses. The intake screens support search, status filters, school-defined required fields, possible duplicate warnings and campus-scoped owner reassignment. Admission confirmations and withdrawal certificates can be printed from their authorized records. Withdrawal keeps the student's enrollment history.

F02 remains open for admissions document upload and retrieval through the [private-files feature](../private-files/tasks.md). Completion requires scoped attachment access and upload verification through that shared service.

The per-school admissions gate defaults to disabled. Only synthetic acceptance tenants enable it while the dependencies and Phase 5 gate remain open. [Tenancy verification](../tenancy-auth/tasks.md#evidence-from-isolated-verification)

## Verification

- [x] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.

### V01 local acceptance evidence

- The admissions acceptance suites passed 14 Vitest and 6 Chromium checks against disposable PostgreSQL and a production-mode Next.js app. Lint, TypeScript compilation, the production build, 14 baseline unit checks and 4 baseline browser checks also passed.
- The withdrawal test verified registrar, other-campus, other-school and foreign-Origin denial. An injected insert failure rolled back the student status, enrollment and operation receipt. A corrected retry succeeded, the identical replay returned the same event, and a changed replay was rejected.
- The offline intake test verified a visible form error, retained input, no saved enquiry after reconnect alone, and exactly one saved enquiry after manual retry. The document tests covered scoped browser print previews.

### V02 Phase 5 release review

Local evidence is recorded. The release gate is open pending F02 attachment upload and retrieval through the shared private-file service, with scoped access tests against that service. Standalone pgTAP remains unrun because this environment has no local Supabase stack with the extension. Staging sign-in, HTTPS and physical print checks, along with applicable Phase 5 adoption and cost evidence, are still pending. [PRD release gates](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md#12-delivery-roadmap-dependencies-and-release-gates)


### Admissions-only review fixes (31 December 2026)

- [x] Effective-date regression: preview is allowed in advance; approval and graduation are blocked until the target year starts in the school's local timezone. A current-year withdrawal remains valid. Post-boundary approval, same-key replay and stale preview denial preserve history.
- [x] Configuration and scope: verified canonical `SUPABASE_URL`, `SUPABASE_AUTH_KEY` and `DATABASE_URL_RUNTIME` example and existing server-only Auth boundary. Verified scoped roles, expired/revoked sessions, feature-gate denial, cross-school/campus and foreign-Origin denials using synthetic identities.
- [x] Integrity: simultaneous conversion with distinct operation IDs produces exactly one student/enrollment; existing same-key conversion, withdrawal rollback/retry and historical certificates remain covered.
- [x] Navigation and scalability: gated Home entry, nested owning-tab indication, consistent Notice labels; stable cursor paging across 101 matching applications; selected-year rollover preview of 2,000 synthetic enrollments with paged review and preserved exceptions.
- [x] Admissions UI: shared design tokens, localized English/Urdu labels and RTL, 320/360/390/1280px browser layout checks, pending/error and certificate preview/print media. No separate app-shell theme implementation or real printer claim.
- [x] Verification: confirmed the existing local CI workflow includes `npm run test:admissions`; recorded observed results below. No push or CI run against these uncommitted edits.

**Observed local evidence (Node 22.24.0):**

Before the server fixes, `node tests/acceptance/admissions-promotion/run.mjs api` reported 22 passing and two expected regression failures: 2,000-record preview returned 409 and the second application page repeated the first 100 rows. Distinct-operation conversion already passed.

After changes:
- `node node_modules/next/dist/bin/next typegen`, `node node_modules/typescript/bin/tsc --noEmit`, `node node_modules/eslint/bin/eslint.js .`: exit 0.
- `node tests/acceptance/admissions-promotion/run.mjs`: exit 0; production Next.js build succeeded, 26 Vitest checks and 11 Chromium acceptance checks passed; protected provisioning, runtime grants/RLS/entitlement denial and absence of the synthetic provider key/password endpoint in browser scripts passed. The provider is an isolated loopback Auth fixture, not real hosted Supabase.
- `node node_modules/vitest/vitest.mjs run`: 14 baseline checks passed. `node node_modules/@playwright/test/cli.js test`: 4 baseline Chromium checks passed (database/provider credentials disabled). `git diff --check`: passed.

Local configuration check (names only, no values read into output): the private `.env` has the canonical `SUPABASE_URL` and `SUPABASE_AUTH_KEY` names, but no `DATABASE_URL_RUNTIME` entry. The restricted dev database connection must be provisioned and configured before real sign-in. No private environment values were edited or used to test a hosted database.

The review-scope implementation and synthetic checks are complete. F02/V02 remain open for the existing `private-files` and roster/transfer dependencies, standalone Supabase pgTAP, real hosted development Auth/HTTPS, physical printing and Phase 5 release review. Do not enable admissions for real schools yet. No new feature started, no production data accessed, no GitHub push/merge/deployment.
