# Payment links and gateway reconciliation

**Priority** P1/P2 gated. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.4, §7.2 and §13.

## Entry points and boundaries

History reconciliation and merchant setup; `/api/v1/payments/webhooks/:provider` plus scoped admin payment requests.

Enable a provider only after merchant, contract and school approval. Keep secrets server-side. Provider attestations must be verified before locally posting; never collect customer PINs or wallet credentials.

## Requirements

- **FR-FEE-009**. Create admin payment request/link through approved JazzCash/Easypaisa or other provider adapter, verify incoming event/ref/amount/currency, dedupe provider event and transaction, reconcile pending/success/failure/refund/chargeback and settlement exceptions.

## Offline policy

Online only. Test with sandbox events.

## Acceptance scenarios

1. **Sandbox integration**. Wrong signature, amount, currency or merchant reference does not post payment. Duplicates and out-of-order events converge to one canonical posting; retries/refund/chargeback link intact.
2. **Browser and API**. Disabled provider refuses requests. An authorized cashier sees reconciliation exceptions and records review; a client redirect or screenshot cannot confirm settlement.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
