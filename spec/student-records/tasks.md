# Student roster, enrollment, guardians and families tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and api coverage. Reject duplicate admission number and cross-school or invalid class enrollment. Permit same number in two schools and same name for different admission numbers.
- [ ] T03. Add browser and integration coverage. Transfer a student, then archive. Prior class and receipts remain reportable. The 12-month grid matches canonical balances for its selected year.
- [ ] T04. Add api coverage. Link two siblings after verified contact. Reject guessed and cross-school linkage. Permit cashier/attendance staff only their allowed profile projection.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add students, enrollments, family and guardian tables with scoped identity/history constraints. Build authorized search, filter, validation and mutation services.
- [ ] F02. Build roster, detail, family management and transfer/archive UIs with explicit state and audit. Integrate fee, attendance, academic and file projections as modules reach their gates.
- [ ] F03. Wire approved roster/draft projections through offline-sync with version checks and enrollment dependency ordering.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
