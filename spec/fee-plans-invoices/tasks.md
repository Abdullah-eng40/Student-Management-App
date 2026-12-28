# Fee plans, invoices and family challans tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and pgtap coverage. Generate PKR 5,000 invoice twice concurrently and see one result. Test February due-day cap, explicit override and changing next-period fee to 5,500 with prior invoice still 5,000.
- [ ] T03. Add integration coverage. Two sibling invoices appear in one family document and balance exactly once. Future-due items stay current, partial credits remain separate and foreign invoice IDs are denied.
- [ ] T04. Add browser coverage. Preview intended class/campus and skipped rows before issuing. Issue the same posted lines in two-copy print and dashboard projections.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add scoped fee-plan versions, deterministic billing periods and invoice uniqueness. Implement exact totals and durable authorized batch issue.
- [ ] F02. Build plan/version settings and invoice preview/issue, authorized PDF/print and status projections used by Home and reports.
- [ ] F03. Integrate allocations and receipt history after payment service invariants pass.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
