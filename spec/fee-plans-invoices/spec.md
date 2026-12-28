# Fee plans, invoices and family challans

**Priority** P0. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.4, §7.1–7.2 and §13.

## Entry points and boundaries

History and `/fees`; `/api/v1/fees/heads`, `/plans`, `/invoices`, `/invoices/generate`, `/invoices/:id` and authorized prints.

Use NUMERIC(12,2) or integer minor units, decimal strings where applicable and immutable issued snapshots. Require enrollment and authorized school/campus scope.

## Requirements

- **FR-FEE-001**. Version fee heads/plans, effective dates and overrides, mandatory/optional charges, scholarships, sibling discounts, waivers and late rules. Preserve issued line and class snapshots.
- **FR-FEE-002**. Preview and issue monthly/ad hoc invoices by billing scope. Enforce school/student/period/scope uniqueness and safe batch replay. Cap due days 29–31 at month end, support explicit overrides and print A4/two-copy individual or family challans.
- **FR-FEE-003**. Derive draft/issued/void and invoice balance states from charges, adjustments/discounts and posted allocations. Separate credit and age only actual past-due balances.

## Offline policy

Show a scoped last-sync view. Invoice issuance and sensitive adjustments are online.

## Acceptance scenarios

1. **Unit and pgTAP**. Generate PKR 5,000 invoice twice concurrently and see one result. Test February due-day cap, explicit override and changing next-period fee to 5,500 with prior invoice still 5,000.
2. **Integration**. Two sibling invoices appear in one family document and balance exactly once. Future-due items stay current, partial credits remain separate and foreign invoice IDs are denied.
3. **Browser**. Preview intended class/campus and skipped rows before issuing. Issue the same posted lines in two-copy print and dashboard projections.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
