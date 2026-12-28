# Timetables and test schedules

**Priority** P0/P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.3, §7.1–7.2 and §13.

## Entry points and boundaries

`/timetables`, `/tests`; `/api/v1/rooms`, `/timetables` and `/test-schedules`.

Scope to campus/class/teacher and terms. Record publication, withdrawal and substitution reasons.

## Requirements

- **FR-CLS-005**. Schedule daily/weekly class subject tests by date. Pair optional start/end, require ordered times, surface conflict warnings and provide chronological calendar/edit/withdraw.
- **FR-CLS-004**. Build class, teacher, room, weekday and period schedules by term with draft/publish, overlap handling, filters, print/export and effective substitutions.

## Offline policy

Read scoped metadata; approved drafts may stage. Publication stays online.

## Acceptance scenarios

1. **Unit and API**. Reject start-only/end-only, start >= end and out-of-term or incompatible resources. Keep ordered daily/weekly events and correct local date labels.
2. **pgTAP and browser**. Concurrent overlapping teacher, room and class reservations cannot both publish. Scope filters properly, log authorized substitution and show approved printable schedule.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
