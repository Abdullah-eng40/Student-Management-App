# HR, salary plans and payroll

**Priority** P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.8, §6–7 and §13.

## Entry points and boundaries

`/hr`, `/payroll`; `/api/v1/hr/staff`, `/payroll/runs`, `/payroll/approve` and `/payslips`.

Restrict detailed payroll/personnel records to explicitly granted HR/accounts/owner. Use approved attendance, school accountant-approved salary rules and explicit separation of approval per policy.

## Requirements

- **FR-HR-001**. Manage school employee identifier, name, campus, department, status/joining, scoped contact/contract, documents and attendance/leave/assignment views. Archive with payroll history intact.
- **FR-HR-002**. Version defined salary, allowances/deductions/advances, create one payroll period run, review attendance, approve/freeze inputs and print scoped payslips/register.
- **FR-HR-003**. Record disbursement method/reference/date, allowable partial/reversal, and atomically link posted ledger/expense without counting twice or replaying payment.

## Offline policy

Payroll, approval and posting are online. Private payroll cache is outside the pilot scope.

## Acceptance scenarios

1. **Unit and pgTAP**. Freeze approved attendance and plan versions; a later plan edit leaves prior payslip intact. Reject duplicate school period run, invalid role and unapproved deductions.
2. **API and browser**. Approve and partially disburse, replay lost response with same ledger posting, reverse under permission. HR/cashier/attendance officer see only their allowed slices.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
