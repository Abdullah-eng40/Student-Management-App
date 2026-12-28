# Fee collection, receipts, reversals and cash closing tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and api coverage. Issue 5,000, post 2,000, replay after lost response and keep same receipt/due 3,000. Post distinct 3,000 then reverse it with approval. Verify paid then due 3,000, exact allocations and retained originals.
- [ ] T03. Add api coverage. Race allocations and reversals, reject over-allocation, amount mismatch, unauthenticated approval and foreign invoice/receipt/report IDs. Replay different payload with same ID yields conflict.
- [ ] T04. Add browser and integration coverage. Exclude offline pending from settled cash, preserve actual/expected discrepancy and audited reopen, print confirmed vs provisional receipt and handle December to January correctly without NaN.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Implement scoped immutable payment/allocation/reversal and cash closing transactions with operation fingerprint, audit and projection consistency.
- [ ] F02. Build collection review, pending/posted/retry states, receipts, filtering and daily close approval. Integrate approved outbox replay and expose reports/reconciliation queries.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
