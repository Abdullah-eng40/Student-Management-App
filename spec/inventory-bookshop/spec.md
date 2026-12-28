# Stock movements and bookshop

**Priority** P1/P2. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.9 and §7.1–7.2.

## Entry points and boundaries

`/inventory` and bookshop workspace; `/api/v1/inventory/items`, `/stock/movements`, `/bookshop/sales` and `/bookshop/returns`.

School/campus/location authorization. Count balances from immutable movements and use one atomic posting path for approved sales, returns and purchase expenses.

## Requirements

- **FR-INV-001**. Manage unique SKU/barcode, supplier, location, opening stock, variants, pricing/cost and reorder threshold. Record receipts/issues/transfers/adjustments/counts; prevent negative stock by default.
- **FR-INV-002**. Sell books/uniform/stationery with optional student/family, method, discount, receipt and authorized return. Post item movement and corresponding finance atomically; link purchase expense once.
- **FR-INV-003**. Report quantities, locations, low stock, movement history, valuation and suppliers using approved valuation method. Optional scanner stays gated. ID cards are owned by cards-gate-check-in.

## Offline policy

No stock or ledger commitment offline. Approved cached figures carry last-sync label.

## Acceptance scenarios

1. **pgTAP and integration**. Race two sales for last item, allow one posted sale; reject negative stock and foreign location. Replay sale/transfer/return and reconcile movement count and ledger totals.
2. **Browser**. Count stock, record discrepancy with approved reason and show low stock and supplier reports. Authorized return cannot exceed original sale quantity.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
