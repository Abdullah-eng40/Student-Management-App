# Timetables and test schedules tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and api coverage. Reject start-only/end-only, start >= end and out-of-term or incompatible resources. Keep ordered daily/weekly events and correct local date labels.
- [ ] T03. Add pgtap and browser coverage. Concurrent overlapping teacher, room and class reservations cannot both publish. Scope filters properly, log authorized substitution and show approved printable schedule.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add room/schedule schema and overlap validation, then build P0 test schedule and class calendar.
- [ ] F02. Build timetable draft/publish, overlap UI, substitutions, authorized filters and export. Integrate optional reviewed AI suggestions only after deterministic validation.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
