# Admissions, promotion and transfer certificates tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add api and pgtap coverage. Race repeated admission conversion requests. Verify one new stable student and enrollment. Reject conversion from rejected status or stale duplicate match.
- [ ] T03. Add browser and integration coverage. Preview mixed cohort rollover with repeat/hold/graduation/unmapped cases. Only approved rows move, past enrollments remain and certificates match the effective transfer.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add admissions state transitions and immutable history, operation receipts and promotion job records.
- [ ] F02. Build intake search, accepted conversion, promotion preview and approval, then scoped certificate/letter templates.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
