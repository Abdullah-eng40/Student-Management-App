# Expenses, accounts and cashbook tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and api coverage. Reject invalid account campus, overscoped actor, double approval/posting and reversal beyond posted amount. Retry the same expense and reconcile exact debit/credit movements.
- [ ] T03. Add browser and integration coverage. Create, approve, post and reverse with distinct authorized actors. Verify a payroll or stock linked record appears exactly once in totals, with audit and scoped export.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Build account/category/expense state and exact shared posting references with transactional audit.
- [ ] F02. Add management review/approval, cashbook, account filters and finance export. Provide a single integration path for payroll and inventory sources.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
