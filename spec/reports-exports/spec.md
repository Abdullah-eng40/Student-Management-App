# Dashboards, reports and durable exports

**Priority** P0/P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.4, §5.10, §7.2 and §13.

## Entry points and boundaries

`/summary`, `/dashboard`, `/analytics/classes`, `/reports`; `/api/v1/reports`, `/analytics` and `/exports`.

Authorize underlying tenant/campus/data access and export separately. Export audit, generated time, minimal fields, safe filenames and retention. Suppress small groups when needed by policy.

## Requirements

- **FR-RPT-001**. Show scoped roster/admissions, net billed/collected/due/partial, fee and attendance trends, missing registers, notices and sync with historical period/class labels and drill-down.
- **FR-RPT-002**. Catalogue roster, admissions/enrollment, guardians, finance/cash/aging, attendance, exam/result/timetable, payroll/expenses/stock, audit, delivery, import and sync exceptions. Gate reports by priority, permissions and module readiness.
- **FR-RPT-003**. Provide period-filtered CSV/PDF and supported XLSX/print. Escape formula-like cells, omit sensitive credential fields, run large exports as durable jobs with scoped re-download and retention; label offline exports stale.
- **FR-FEE-011 reporting consumer**. Use canonical fee projections, three months across year boundaries, correctly derived collection rate and no double counting for siblings or allocations.

## Offline policy

Use scoped cached aggregate only, labeled last-sync. Uncached large exports and final numbers require online processing.

## Acceptance scenarios

1. **Unit and API**. Empty classrooms and zero denominators are handled, historical class survives transfer, December/January periods correct, credits and reversal totals reconcile and campus/granularity filters do not leak.
2. **Integration and browser**. CSV formula inputs, safe filenames and minimal output match displayed sums. Deny unauthorized export and downloading by foreign ID. Replay worker without duplicate final artifact.
3. **Performance and browser**. Exercise indexed paging and authorized drill-down with PRD-sized synthetic school; spreadsheet/PDF print fits, archived artifacts expire and offline figures show last sync.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
