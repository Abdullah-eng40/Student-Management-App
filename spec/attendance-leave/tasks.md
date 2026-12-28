# Attendance registers, leave and corrections tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and api coverage. Reject duplicates and out-of-scope or inactive enrollment, detect non-working date policy, validate overlapping leave and require amendment when locked.
- [ ] T03. Add browser and integration coverage. Mark 30 students offline, close/reopen and reconnect, each row persists exactly once. A competing operator edit surfaces conflict and only accepted records enter totals/approved alerts.
- [ ] T04. Add api coverage. Payroll consumes approved staff attendance only. An attendance operator cannot inspect unrelated student/HR data.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add unique register/session/record migration, reliable enrollment snapshot, change and leave lifecycle.
- [ ] F02. Build authorized manual/bulk marking, lock/approve, corrections and offline adapter. Add leave, staff time and reporting after register verification.
- [ ] F03. Link accepted alerts to notification consent/approval and expose approved staff times to payroll.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
