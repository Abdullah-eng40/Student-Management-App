# Payment links and gateway reconciliation tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add sandbox integration coverage. Wrong signature, amount, currency or merchant reference does not post payment. Duplicates and out-of-order events converge to one canonical posting; retries/refund/chargeback link intact.
- [ ] T03. Add browser and api coverage. Disabled provider refuses requests. An authorized cashier sees reconciliation exceptions and records review; a client redirect or screenshot cannot confirm settlement.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Confirm provider contract and sandbox. Define adapter, verified inbound event envelope, unique constraints and settlement state machine.
- [ ] F02. Wire accepted transactions to the existing ledger service and provide scoped reconciliation, dead-letter and retry views.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
