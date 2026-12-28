# Assessments, marks, grading and results

**Priority** P0/P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.6, §7.1–7.3 and §13.

## Entry points and boundaries

`/results`, `/assessments`, `/report-cards`; `/api/v1/assessments`, `/marks`, `/results` and `/report-cards`.

Coordinator scopes data by class/subject; explicit lock/publish permission. Keep individual reports and marks private, and manage class-wide files only for explicit audiences.

## Requirements

- **FR-EXM-001**. Configure assessment categories, class/term/subject, date, max/pass marks, weights and versioned grading policy. Provide datesheets, print filters and lifecycle to locked/published/cancelled.
- **FR-EXM-004**. Manage existing class-file flow with exam/class metadata, relative time, supported 5 MiB PDF/images, private preview/download, authorized draft delete and audited publish/withdrawal.
- **FR-EXM-002**. Draft mark entry/import/paste with per-row and range validation, correct absent/exempt/missing vs zero, retain correction history and reject invalid/incomplete publication except approved labeled partial release.
- **FR-EXM-003**. Calculate exact weighted totals and grade bands from versioned rules; report cards include permitted attendance, branding, remarks and optional approved tie/rank behavior.

## Offline policy

Read approved metadata and stage allowed drafts. Publish, withdraw and private files require online access under policy.

## Acceptance scenarios

1. **Unit and API**. Distinguish zero, missing, exempt and absent; reject score above max, overlapping bands and stale grading versions. Check exact thresholds and allowed partial publication label.
2. **Browser and integration**. List/upload/preview/download a class result through private-files; publish then withdraw. Validate individual result ID denied outside its authorized user scope and no shared file leaks marks.
3. **pgTAP**. Reject duplicate assessment/subject/enrollment mark and concurrent unauthorized publish/mark mutation. A new grade policy preserves historical report card results.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
