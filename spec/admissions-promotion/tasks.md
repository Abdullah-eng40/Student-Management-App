# Admissions, promotion and transfer certificates tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [x] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [x] T02. Add API and pgTAP coverage. Race repeated admission conversion requests. Verify one new stable student and enrollment. Reject conversion from rejected status or stale duplicate match.
- [x] T03. Add browser and integration coverage. Preview mixed cohort rollover with repeat/hold/graduation/unmapped cases. Only approved rows move, past enrollments remain and certificates match the effective transfer.
- [x] T04. Run the new tests and record expected failures for the behaviors still missing.

The disposable PostgreSQL fixture provisions both schools, all actors and the stale duplicate student. The API and browser tests use hashed, expiring sessions and the application's scoped runtime queries. The runner reseeds between suites.

The production build and local T04 run passed all 11 Vitest checks and 3 Chromium checks. T04 remains open for the standalone pgTAP suite, which requires the local Supabase stack and extension. [Test commands](plan.md#run-the-acceptance-tests)

## Feature work

- [ ] F01. Add admissions state transitions and immutable history, operation receipts and promotion job records.
- [ ] F02. Build intake search, accepted conversion, promotion preview and approval, then scoped certificate/letter templates.

The tested slice covers accepted conversion, intake search, promotion preview and approval, and transfer certificate preview and print. The broader intake pipeline and remaining letter and certificate templates still need implementation.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
