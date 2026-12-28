# HR, salary plans and payroll tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and pgtap coverage. Freeze approved attendance and plan versions; a later plan edit leaves prior payslip intact. Reject duplicate school period run, invalid role and unapproved deductions.
- [ ] T03. Add api and browser coverage. Approve and partially disburse, replay lost response with same ledger posting, reverse under permission. HR/cashier/attendance officer see only their allowed slices.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Extend base staff schema with scoped HR details and documents. Add effective salary plans, run inputs and approval snapshots.
- [ ] F02. Implement authorized HR register, payslips and disbursements through expense ledger, with historical reporting.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
