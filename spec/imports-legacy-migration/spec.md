# Roster import and legacy migration

**Priority** P0. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.10, §11 and §13.

## Entry points and boundaries

`/bulk-import`, `/api/v1/imports/preview` and `/imports/commit`; isolated migration scripts and reconciliation reports.

Use approved synthetic fixtures and explicit tenancy mappings. Redact/reject credentials and keep backfill provenance, row decisions and audit.

## Requirements

- **FR-IMP-001**. Accept CSV, headerless/pasted CSV and XLSX with BOM, quoted fields and blank row handling. Use the PRD template fields; require admission/name and active class/fee plan. Use explicit conversion for unsupported XLS.
- **FR-IMP-002**. Preview row-indexed errors and duplicate candidates with skip/update. Revalidate bounded commit batches, preserve stable IDs and report added/updated/skipped/failed. Verify the guardian/invite separately.
- **Legacy migration**. Inventory existing app/data, snapshot and restore test, backfill approved tenant/campus/year and original IDs, map 0–11 legacy months, reconcile verified billed amounts/payments, privatize files, migrate invite/reset state and validate isolation/journals.
- **Cutover**. Retain legacy mappings and discrepancy sign-off, verify staging reconciliation and portal compatibility if discovered, then obtain change approval and validate rollback/forward recovery.

## Offline policy

Approved non-sensitive draft data can stage within device lease. Final dedup, validation and commit are online.

## Acceptance scenarios

1. **Unit and API**. Parse BOM, quoted commas, headerless/paste/XLSX, empty rows and missing/invalid school lookup. Reject credential columns and explicit unsupported XLS. Return source row numbers.
2. **API and pgTAP**. Retry a mixed-validity commit and preserve stable IDs and accurate counters. Reject foreign classes/fee plans and confirm no inferred guardian linkage.
3. **Migration integration**. Restore a synthetic snapshot, migrate twice, check months 0 and 11, retain historic payments and flag unknown billed amounts or tenant mapping. Compare counts, exact balances and private file access before cutover.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
