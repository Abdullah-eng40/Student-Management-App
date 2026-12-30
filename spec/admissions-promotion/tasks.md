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

## Verification

- [x] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.

### V01 local acceptance evidence

- The admissions acceptance suites passed 14 Vitest and 6 Chromium checks against disposable PostgreSQL and a production-mode Next.js app. Lint, TypeScript compilation, the production build, 14 baseline unit checks and 4 baseline browser checks also passed.
- The withdrawal test verified registrar, other-campus, other-school and foreign-Origin denial. An injected insert failure rolled back the student status, enrollment and operation receipt. A corrected retry succeeded, the identical replay returned the same event, and a changed replay was rejected.
- The offline intake test verified a visible form error, retained input, no saved enquiry after reconnect alone, and exactly one saved enquiry after manual retry. The document tests covered scoped browser print previews.

### V02 Phase 5 release review

Local evidence is recorded. The release gate is open pending F02 attachment upload and retrieval through the shared private-file service, with scoped access tests against that service. Standalone pgTAP remains unrun because this environment has no local Supabase stack with the extension. Staging sign-in, HTTPS and physical print checks, along with applicable Phase 5 adoption and cost evidence, are still pending. [PRD release gates](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md#12-delivery-roadmap-dependencies-and-release-gates)
