# Expenses, accounts and cashbook

**Priority** P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.4, §6–7 and §13.

## Entry points and boundaries

`/expenses`, `/accounts`; `/api/v1/expenses` and `/accounts`.

Require explicit permission for expense create/approve/post/reverse. Preserve immutable posted entries and separate creation and approval where configured. School accountant confirms policy.

## Requirements

- **FR-FEE-010**. Track category, payee, amount, attachment, branch and cash/bank fund. Enforce requested/approved/posted/reversed workflow and exact account movements, income/expense and accountant export. Reuse linked payroll and bookshop postings without duplicating totals.

## Offline policy

Approvals and postings are online.

## Acceptance scenarios

1. **pgTAP and API**. Reject invalid account campus, overscoped actor, double approval/posting and reversal beyond posted amount. Retry the same expense and reconcile exact debit/credit movements.
2. **Browser and integration**. Create, approve, post and reverse with distinct authorized actors. Verify a payroll or stock linked record appears exactly once in totals, with audit and scoped export.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
