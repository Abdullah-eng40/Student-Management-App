# Roster import and legacy migration tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and api coverage. Parse BOM, quoted commas, headerless/paste/XLSX, empty rows and missing/invalid school lookup. Reject credential columns and explicit unsupported XLS. Return source row numbers.
- [ ] T03. Add api and pgtap coverage. Retry a mixed-validity commit and preserve stable IDs and accurate counters. Reject foreign classes/fee plans and confirm no inferred guardian linkage.
- [ ] T04. Add migration integration coverage. Restore a synthetic snapshot, migrate twice, check months 0 and 11, retain historic payments and flag unknown billed amounts or tenant mapping. Compare counts, exact balances and private file access before cutover.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Build format-aware parsers, safe preview and revalidation services; resolve fee-plan checks against fee-plans-invoices.
- [ ] F02. Implement durable bounded commit jobs and import review. Extend templates only as receiving modules validate their rules.
- [ ] F03. Version migration mappings and reconcile student/class, finance and private objects in isolated staging before cutover.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
