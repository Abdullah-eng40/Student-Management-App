# Classes, calendar, subjects and staff assignments

**Priority** P0. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.3, §7.1–7.2.

## Entry points and boundaries

`/classes`, `/staff`; `/api/v1/years`, `/terms`, `/classes`, `/sections`, `/subjects`, `/staff` and `/assignments`.

Registrar and academic coordinator operate within assigned campuses. Personnel documents require separate permission. Preserve dated assignments for reporting.

## Requirements

- **FR-CLS-001**. Configure years, terms, calendar/holidays, grades, sections and subjects with normalized scoped uniqueness and editable school/coaching labels.
- **FR-CLS-002**. Show counts and class histories from active enrollments. Protect class archive/delete with dependent data or enrollment, including concurrent writes.
- **FR-CLS-003**. Store stable teacher/staff IDs, primary teacher, campus/class/subject assignments, availability, status and effective dates. Invite staff only for explicitly granted management roles.

## Offline policy

Scoped calendar and class metadata can be read from an approved projection. Assignment mutations follow versioned outbox policy when approved.

## Acceptance scenarios

1. **pgTAP and integration**. Reject case/space duplicate grades in the same scope and invalid cross-campus references. Race class archive against assignment and verify neither state creates an orphan.
2. **Unit and browser**. An inactive historical assignment remains queryable but leaves the active count. A school-local holiday is reflected in authorized calendar views.
3. **API**. Academic coordinator can read authorized assignment fields but receives a denied response for private staff documents outside explicit grants.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
