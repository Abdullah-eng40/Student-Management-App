# Student roster, enrollment, guardians and families

**Priority** P0. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.2, §7.1–7.2 and §8.

## Entry points and boundaries

Home, `/students/[id]`, `/guardians`, `/families`; `/api/v1/students`, `/guardians`, `/families` and `/enrollments`.

Use school admission/GR number for canonical identity and preserve stable UUIDs. Sensitive profile fields and attachments require explicit authorization. Family linkage requires verified action.

## Requirements

- **FR-STU-001**. Create/edit a stable student and active enrollment with year/campus/class/section, fee plan and scoped optional fields. Search authorized roster locally or remotely by identity, enrollment and fee filters.
- **FR-STU-002**. Show guardian links, enrollment history, 12-month fee view by year, receipts, attendance, published academic records, documents and audit according to permission.
- **FR-STU-003**. Support multiple guardians and siblings, verified relationships, household grouping and preferred contact. Family challans aggregate independent obligations.
- **FR-STU-004**. Record effective-dated transfers and leave/withdrawn/graduated/archive status with reasons. Keep historical classes, enrollment, finance and attendance; authorize unreferenced draft cleanup.

## Offline policy

Read the decrypted scoped roster and queue approved safe drafts. Activation and unverified contact actions stay online.

## Acceptance scenarios

1. **pgTAP and API**. Reject duplicate admission number and cross-school or invalid class enrollment. Permit same number in two schools and same name for different admission numbers.
2. **Browser and integration**. Transfer a student, then archive. Prior class and receipts remain reportable. The 12-month grid matches canonical balances for its selected year.
3. **API**. Link two siblings after verified contact. Reject guessed and cross-school linkage. Permit cashier/attendance staff only their allowed profile projection.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
