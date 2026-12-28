# Stock movements and bookshop tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and integration coverage. Race two sales for last item, allow one posted sale; reject negative stock and foreign location. Replay sale/transfer/return and reconcile movement count and ledger totals.
- [ ] T03. Add browser coverage. Count stock, record discrepancy with approved reason and show low stock and supplier reports. Authorized return cannot exceed original sale quantity.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add scoped inventory and reconciled movement ledger with transaction-level quantity constraints.
- [ ] F02. Add stock/adjustment/reorder views, atomic purchases/sales/returns and verified valuation reports. Integrate scanner after route approval.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
