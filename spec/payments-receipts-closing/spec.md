# Fee collection, receipts, reversals and cash closing

**Priority** P0. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.4, §7.1–7.2, §8 and §13.

## Entry points and boundaries

History, fee counter and closing pages; `/api/v1/fees/payments`, `/payments/:id/reverse`, `/receipts`, `/credits` and `/closings`.

Persist exact immutable posted amounts, scoped links and unique numbers. Business write, linked postings, audit, mutation receipt and sync journal commit atomically. Require explicit reversal/reopen permissions.

## Requirements

- **FR-FEE-004**. Accept full, partial, multiple or advance cash/bank/manual payments, splitting authorized obligations including siblings. Validate exact totals, allocate with row-level concurrency control and replay stable operation IDs.
- **FR-FEE-005**. Print/download authorized receipt details and provide newest-first history with date, class/campus, student, method, status and reliable totals. Use safe Unknown for absent legacy references.
- **FR-FEE-006**. Append approved amount/reason refund, reversal or adjustment linked to original, within unreversed balance, and reverse allocations atomically. Preserve receipts and adjust/reissue safely.
- **FR-FEE-007**. Close cashier collections by campus/date/method with opening, posted movements, expected/actual/discrepancy, approval and audited reopening.
- **FR-FEE-011**. Report expected/billed, net posted, outstanding, unapplied credit, rates and paid/partial/overdue counts with historical periods and class/campus comparisons.

## Offline policy

Only authorized provisional cash collection queues on a trusted device. Final receipts and settled totals require server commit.

## Acceptance scenarios

1. **pgTAP and API**. Issue 5,000, post 2,000, replay after lost response and keep same receipt/due 3,000. Post distinct 3,000 then reverse it with approval. Verify paid then due 3,000, exact allocations and retained originals.
2. **API**. Race allocations and reversals, reject over-allocation, amount mismatch, unauthenticated approval and foreign invoice/receipt/report IDs. Replay different payload with same ID yields conflict.
3. **Browser and integration**. Exclude offline pending from settled cash, preserve actual/expected discrepancy and audited reopen, print confirmed vs provisional receipt and handle December to January correctly without NaN.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
