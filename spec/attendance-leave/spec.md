# Attendance registers, leave and corrections

**Priority** P0/P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.5, §7.1–7.2, §8 and §13.

## Entry points and boundaries

`/attendance`, Class and Announcements leave review; `/api/v1/attendance/*` and `/leave`.

Require assigned school/campus/register scope, school-local session date and enrollment effective on that date. Use authorized amendments for locked records.

## Requirements

- **FR-ATT-001**. List active enrollment and present/absent/late/leave/unmarked states for a unique register/session. Support bulk present with exceptions and configured working-day, draft, submit, lock/approve policies.
- **FR-ATT-002**. Use trusted offline device roster and date scope. Queue atomic records, display pending/confirmed and resolve stale conflicts without silently overwriting.
- **FR-ATT-003**. Accept office leave requests for student/staff with validated periods/overlaps, optional private attachments/notes, review and approved leave applied visibly to locked sessions.
- **FR-ATT-004**. Produce daily/monthly reports for absence/late/missing/unsubmitted, staff clock-in/out and approved corrections for payroll and scoped alerts.

## Offline policy

Authorized student register captures queue by lease. Leave approval and payroll exposure wait for online approval.

## Acceptance scenarios

1. **pgTAP and API**. Reject duplicates and out-of-scope or inactive enrollment, detect non-working date policy, validate overlapping leave and require amendment when locked.
2. **Browser and integration**. Mark 30 students offline, close/reopen and reconnect, each row persists exactly once. A competing operator edit surfaces conflict and only accepted records enter totals/approved alerts.
3. **API**. Payroll consumes approved staff attendance only. An attendance operator cannot inspect unrelated student/HR data.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
